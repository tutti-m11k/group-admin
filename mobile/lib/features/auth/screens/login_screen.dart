import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../widgets/organization_code_field.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _facilityController = TextEditingController();
  final _formKey = GlobalKey<FormState>();

  String? _errorMessage;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _facilityController.dispose();
    super.dispose();
  }

  void _submitGoogleLogin() async {
    final router = GoRouter.of(context);
    final authService = context.read<AuthService>();
    try {
      await authService.signInWithGoogle(facilityCode: _facilityController.text);
      if (authService.isAuthenticated) {
        router.go('/dashboard');
      }
    } catch (e) {
      if (mounted) {
        final msg = e is ApiException
            ? e.message
            : 'Błąd logowania przez Google: ${e.toString()}';
        setState(() {
          _errorMessage = msg;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: AppTheme.accent),
        );
      }
    }
  }

  void _submitLogin() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() {
      _errorMessage = null;
    });

    final authService = context.read<AuthService>();
    try {
      await authService.login(
        _emailController.text.trim(),
        _passwordController.text,
        facilityCode: _facilityController.text.trim(),
      );
      if (mounted && authService.isAuthenticated) {
        context.go('/dashboard');
      }
    } catch (e) {
      if (mounted) {
        final msg = e is ApiException
            ? e.message
            : 'Nieprawidłowy e-mail lub hasło.';
        setState(() {
          _errorMessage = msg;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: AppTheme.accent),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final authService = context.watch<AuthService>();
    final showGoogleLogin = defaultTargetPlatform != TargetPlatform.iOS;

    return Scaffold(
      backgroundColor: AppTheme.background,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Align(alignment: Alignment.centerLeft, child: BrandMark(size: 56)),
                    const SizedBox(height: 28),
                    Text(
                      'Zaloguj się',
                      style: TextStyle(fontSize: 30, fontWeight: FontWeight.w800, color: AppTheme.textPrimary, letterSpacing: -0.6),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Angaże, plan dnia i umowy w jednym miejscu.',
                      style: TextStyle(fontSize: 15, color: AppTheme.textSecondary),
                    ),
                    const SizedBox(height: 32),
                    TextFormField(
                      controller: _emailController,
                      keyboardType: TextInputType.emailAddress,
                      autocorrect: false,
                      enableSuggestions: false,
                      textCapitalization: TextCapitalization.none,
                      validator: (val) => val == null || val.isEmpty ? 'Wprowadź adres e-mail' : null,
                      decoration: const InputDecoration(labelText: 'Adres e-mail', prefixIcon: Icon(Icons.mail_outline)),
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _passwordController,
                      obscureText: true,
                      autocorrect: false,
                      enableSuggestions: false,
                      validator: (val) => val == null || val.isEmpty ? 'Wprowadź hasło' : null,
                      decoration: const InputDecoration(labelText: 'Hasło', prefixIcon: Icon(Icons.lock_outline)),
                    ),
                    const SizedBox(height: 6),
                    OrganizationCodeField(controller: _facilityController),
                    if (_errorMessage != null) ...[
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppTheme.danger.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: AppTheme.danger.withValues(alpha: 0.3)),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.error_outline_rounded, color: AppTheme.danger, size: 20),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(_errorMessage!, style: TextStyle(color: AppTheme.danger, fontWeight: FontWeight.w600, fontSize: 13)),
                            ),
                          ],
                        ),
                      ),
                    ],
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        onPressed: () => context.push('/forgot-password'),
                        child: const Text('Nie pamiętasz hasła?'),
                      ),
                    ),
                    const SizedBox(height: 8),
                    ElevatedButton(
                      onPressed: authService.isLoading ? null : _submitLogin,
                      child: authService.isLoading
                          ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Text('Zaloguj się'),
                    ),
                    if (showGoogleLogin) ...[
                      const SizedBox(height: 20),
                      // Google jest dostępny na Androidzie. Na iOS pozostaje
                      // logowanie e-mail, dopóki nie dodamy Sign in with Apple.
                      Row(
                        children: [
                          Expanded(child: Divider(color: AppTheme.cardBorderColor)),
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            child: Text('lub', style: TextStyle(color: AppTheme.textSecondary, fontSize: 13)),
                          ),
                          Expanded(child: Divider(color: AppTheme.cardBorderColor)),
                        ],
                      ),
                      const SizedBox(height: 20),
                      OutlinedButton.icon(
                        icon: const Icon(Icons.g_mobiledata, size: 28),
                        label: const Text('Kontynuuj z Google'),
                        onPressed: authService.isLoading ? null : _submitGoogleLogin,
                      ),
                    ],
                    const SizedBox(height: 28),
                    Wrap(
                      alignment: WrapAlignment.center,
                      children: [
                        Text('Pierwszy raz w aplikacji? ', style: TextStyle(color: AppTheme.textSecondary, fontSize: 14)),
                        GestureDetector(
                          onTap: () => context.push('/register'),
                          child: Text('Załóż konto', style: TextStyle(color: AppTheme.primary, fontWeight: FontWeight.w700, fontSize: 14)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
