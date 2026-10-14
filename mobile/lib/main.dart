import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'core/services/auth_service.dart';
import 'core/services/deep_links.dart';
import 'core/services/theme_provider.dart';

import 'features/auth/screens/forgot_password_screen.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/auth/screens/register_screen.dart';
import 'features/dashboard/screens/dashboard_screen.dart';
import 'features/invitations/screens/invitations_screen.dart';
import 'features/invitations/services/invitation_service.dart';
import 'features/onboarding/screens/onboarding_screen.dart';
import 'features/sheet_music/services/sheet_music_repository.dart';
import 'features/splash/screens/splash_screen.dart';
import 'features/workforce/services/workforce_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  Intl.defaultLocale = 'pl';
  await initializeDateFormatting('pl');
  try {
    await Firebase.initializeApp();
  } catch (_) {
    // Aplikacja i centrum powiadomień działają także w środowisku lokalnym bez
    // skonfigurowanego projektu Firebase; jedynie systemowy push jest pomijany.
  }
  SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);
  // AppLinks tworzymy jak najwcześniej, żeby nie zgubić linku z zimnego startu.
  runApp(GroupAdminApp(links: AppLinks().uriLinkStream));
}

class GroupAdminApp extends StatefulWidget {
  /// Linki otwierające aplikację (np. `groupadmin://invite/{token}`).
  final Stream<Uri>? links;

  const GroupAdminApp({super.key, this.links});

  @override
  State<GroupAdminApp> createState() => _GroupAdminAppState();
}

class _GroupAdminAppState extends State<GroupAdminApp> {
  late final AuthService _authService;
  late final ThemeProvider _themeProvider;
  late final WorkforceService _workforceService;
  late final InvitationService _invitationService;
  late final SheetMusicRepository _sheetMusicRepository;
  StreamSubscription<Uri>? _linkSubscription;
  GoRouter? _router;
  bool _pushRegistrationStarted = false;
  // Zaproszenie z linku czeka na zalogowanie (i ewentualny onboarding).
  String? _pendingInvitePath;

  @override
  void initState() {
    super.initState();
    _authService = AuthService();
    _themeProvider = ThemeProvider();
    _workforceService = WorkforceService();
    _invitationService = InvitationService();
    _sheetMusicRepository = SheetMusicRepository();
    _authService.addListener(_handleAuthStateChanged);
    _linkSubscription = widget.links?.listen(_handleLink, onError: (_) {});
  }

  void _handleLink(Uri uri) {
    final token = inviteTokenFromUri(uri);
    if (token == null) return;
    final path = '/invite/${Uri.encodeComponent(token)}';
    final router = _router;
    if (router == null) {
      _pendingInvitePath = path;
    } else {
      router.go(path);
    }
  }

  void _handleAuthStateChanged() {
    if (_authService.isAuthenticated && !_pushRegistrationStarted) {
      _pushRegistrationStarted = true;
      unawaited(_workforceService.registerPushToken());
    } else if (!_authService.isAuthenticated && _pushRegistrationStarted) {
      _pushRegistrationStarted = false;
      unawaited(_workforceService.stopPushTokenRefresh());
      _invitationService.clear();
      // Nuty są licencjonowane per angaż — nie zostawiamy ich po wylogowaniu.
      unawaited(_sheetMusicRepository.clear().catchError((_) {}));
    }
  }

  @override
  void dispose() {
    _authService.removeListener(_handleAuthStateChanged);
    unawaited(_linkSubscription?.cancel());
    _workforceService.dispose();
    _invitationService.dispose();
    super.dispose();
  }

  void _initRouterOnce() {
    if (_router != null) return;

    _router = GoRouter(
      refreshListenable: _authService,
      initialLocation: _authService.isAuthenticated ? '/dashboard' : '/login',
      redirect: (context, state) {
        final isAuth = _authService.isAuthenticated;
        final loc = state.matchedLocation;
        final isAuthRoute =
            loc == '/login' || loc == '/register' || loc == '/forgot-password';
        final isInvite = loc.startsWith('/invite/');

        if (!isAuth) {
          if (isInvite) _pendingInvitePath = loc;
          return isAuthRoute ? null : '/login';
        }
        if (_authService.onboardingPending) {
          return loc == '/onboarding' ? null : '/onboarding';
        }
        final pendingInvite = _pendingInvitePath;
        if (pendingInvite != null) {
          _pendingInvitePath = null;
          if (loc != pendingInvite) return pendingInvite;
        }
        if (isAuthRoute || loc == '/onboarding') return '/dashboard';
        return null;
      },
      routes: [
        GoRoute(
          path: '/login',
          builder: (context, state) => const LoginScreen(),
        ),
        GoRoute(
          path: '/register',
          builder: (context, state) => const RegisterScreen(),
        ),
        GoRoute(
          path: '/forgot-password',
          builder: (context, state) => const ForgotPasswordScreen(),
        ),
        GoRoute(
          path: '/dashboard',
          builder: (context, state) => const DashboardScreen(),
        ),
        GoRoute(
          path: '/onboarding',
          builder: (context, state) => const OnboardingScreen(),
        ),
        GoRoute(
          path: '/invite/:token',
          builder: (context, state) =>
              InvitationLinkScreen(token: state.pathParameters['token']!),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: _authService),
        ChangeNotifierProvider.value(value: _themeProvider),
        ChangeNotifierProvider.value(value: _workforceService),
        ChangeNotifierProvider.value(value: _invitationService),
        Provider.value(value: _sheetMusicRepository),
      ],
      child: Consumer<AuthService>(
        builder: (context, auth, _) {
          if (!auth.isInitialized) {
            return const MaterialApp(
              debugShowCheckedModeBanner: false,
              home: SplashScreen(),
            );
          }

          _initRouterOnce();

          return Consumer<ThemeProvider>(
            builder: (context, themeProvider, _) {
              return MaterialApp.router(
                title: 'Group Admin',
                debugShowCheckedModeBanner: false,
                theme: themeProvider.currentTheme.toThemeData(),
                locale: const Locale('pl'),
                supportedLocales: const [Locale('pl')],
                localizationsDelegates: const [
                  GlobalMaterialLocalizations.delegate,
                  GlobalWidgetsLocalizations.delegate,
                  GlobalCupertinoLocalizations.delegate,
                ],
                routerConfig: _router,
              );
            },
          );
        },
      ),
    );
  }
}
