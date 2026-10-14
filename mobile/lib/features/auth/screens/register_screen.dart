import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';
import '../../../core/theme/app_theme.dart';
import '../widgets/organization_code_field.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _facilityController = TextEditingController();
  final _codeController = TextEditingController();
  final _formKey = GlobalKey<FormState>();

  bool _codeSent = false;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _facilityController.dispose();
    _codeController.dispose();
    super.dispose();
  }

  void _requestCode() async {
    if (_emailController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Wprowadź adres e-mail.')),
      );
      return;
    }

    final auth = context.read<AuthService>();
    try {
      await auth.requestRegistrationCode(
        _emailController.text.trim(),
        facilityCode: _facilityController.text,
      );
      setState(() {
        _codeSent = true;
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Kod weryfikacyjny wysłaliśmy na Twój e-mail.'),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              e is ApiException ? e.message : 'Błąd: ${e.toString()}',
            ),
          ),
        );
      }
    }
  }

  void _submitRegister() async {
    if (!_formKey.currentState!.validate()) return;

    final auth = context.read<AuthService>();
    try {
      // Po zalogowaniu router sam kieruje na onboarding wizytówki.
      await auth.register(
        _emailController.text.trim(),
        _passwordController.text,
        _codeController.text.trim(),
        facilityCode: _facilityController.text,
      );
      if (mounted && auth.isAuthenticated) {
        context.go('/onboarding');
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              e is ApiException
                  ? e.message
                  : 'Błąd rejestracji: ${e.toString()}',
            ),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthService>();

    return Scaffold(
      appBar: AppBar(title: const Text('')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Załóż konto wykonawcy',
                  style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, letterSpacing: -0.5),
                ),
                const SizedBox(height: 8),
                Text(
                  'Konto jest Twoje, niezależnie od organizacji. Po rejestracji uzupełnisz wizytówkę, a organizatorzy zaproszą Cię do składu i wyślą propozycje angaży.',
                  style: TextStyle(color: AppTheme.textSecondary),
                ),
                const SizedBox(height: 28),

                TextFormField(
                  controller: _emailController,
                  keyboardType: TextInputType.emailAddress,
                  style: TextStyle(color: AppTheme.textPrimary),
                  autocorrect: false,
                  enableSuggestions: false,
                  textCapitalization: TextCapitalization.none,
                  validator: (v) =>
                      v == null || v.isEmpty ? 'E-mail jest wymagany' : null,
                  decoration: InputDecoration(
                    labelText: 'Adres e-mail',
                    prefixIcon: const Icon(Icons.mail_outline),
                  ),
                ),
                const SizedBox(height: 6),
                OrganizationCodeField(
                  controller: _facilityController,
                  helperText: 'Tylko jeśli biuro produkcji przekazało Ci kod. Zaproszenie e-mailem działa bez niego.',
                ),
                const SizedBox(height: 16),

                if (!_codeSent) ...[
                  OutlinedButton(
                    onPressed: _requestCode,
                    child: const Text('Wyślij kod weryfikacyjny'),
                  ),
                ] else ...[
                  TextFormField(
                    controller: _codeController,
                    keyboardType: TextInputType.number,
                    style: TextStyle(color: AppTheme.textPrimary),
                    validator: (v) => v == null || v.isEmpty
                        ? 'Wprowadź kod weryfikacyjny'
                        : null,
                    decoration: InputDecoration(
                      labelText: 'Kod z wiadomości e-mail',
                      prefixIcon: const Icon(Icons.pin_outlined),
                    ),
                  ),
                  const SizedBox(height: 16),

                  TextFormField(
                    controller: _passwordController,
                    obscureText: true,
                    autocorrect: false,
                    enableSuggestions: false,
                    style: TextStyle(color: AppTheme.textPrimary),
                    validator: (v) => v == null || v.length < 6
                        ? 'Hasło musi mieć co najmniej 6 znaków'
                        : null,
                    decoration: InputDecoration(
                      labelText: 'Hasło',
                      prefixIcon: const Icon(Icons.lock_outline),
                    ),
                  ),
                  const SizedBox(height: 24),

                  ElevatedButton(
                    onPressed: auth.isLoading ? null : _submitRegister,
                    child: auth.isLoading
                        ? const CircularProgressIndicator(color: Colors.white)
                        : const Text('Załóż konto'),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
