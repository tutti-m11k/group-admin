import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';
import '../../../core/theme/app_theme.dart';
import '../../workforce/models/profile_options.dart';
import '../../workforce/models/workforce_models.dart';
import '../../workforce/services/workforce_service.dart';
import '../../workforce/widgets/engagement_widgets.dart';
import '../../workforce/widgets/visibility_picker.dart';

/// Pierwsze kroki po rejestracji: wizytówka (instrumenty, miasto) i widoczność
/// profilu. Z tych danych organizatorzy budują składy, więc prosimy o nie od razu.
class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _formKey = GlobalKey<FormState>();
  final _firstName = TextEditingController();
  final _lastName = TextEditingController();
  final _instruments = TextEditingController();
  final _city = TextEditingController();
  String _type = 'musician';
  String _visibility = 'public';
  bool _saving = false;

  @override
  void dispose() {
    for (final controller in [_firstName, _lastName, _instruments, _city]) {
      controller.dispose();
    }
    super.dispose();
  }

  String? _value(TextEditingController controller) => controller.text.trim().isEmpty ? null : controller.text.trim();

  Future<void> _finish({required bool save}) async {
    final auth = context.read<AuthService>();
    final service = context.read<WorkforceService>();
    if (save) {
      if (!_formKey.currentState!.validate()) return;
      setState(() => _saving = true);
      final names = splitInstruments(_instruments.text);
      try {
        await service.saveProfile(
          PerformerProfileModel(
            firstName: _value(_firstName),
            lastName: _value(_lastName),
            performerType: _type,
            city: _value(_city),
            visibility: _visibility,
            instruments: [
              for (var index = 0; index < names.length; index++) InstrumentModel(name: names[index], isPrimary: index == 0),
            ],
          ),
        );
      } catch (error) {
        if (mounted) {
          setState(() => _saving = false);
          showAppMessage(context, error is ApiException ? error.message : error.toString(), error: true);
        }
        return;
      }
    }
    await auth.completeOnboarding();
    if (mounted) context.go('/dashboard');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        backgroundColor: AppTheme.background,
        automaticallyImplyLeading: false,
        actions: [
          TextButton(onPressed: _saving ? null : () => _finish(save: false), child: const Text('Pomiń na razie')),
        ],
      ),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 32),
            children: [
              Text(
                'Twoja wizytówka',
                style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: AppTheme.textPrimary, letterSpacing: -0.5),
              ),
              const SizedBox(height: 8),
              Text(
                'Organizatorzy szukają wykonawców po instrumencie i mieście. Uzupełnij podstawy teraz, resztę dodasz w zakładce Profil.',
                style: TextStyle(color: AppTheme.textSecondary, height: 1.4),
              ),
              const SizedBox(height: 24),
              Row(children: [
                Expanded(child: TextFormField(controller: _firstName, decoration: const InputDecoration(labelText: 'Imię'))),
                const SizedBox(width: 10),
                Expanded(child: TextFormField(controller: _lastName, decoration: const InputDecoration(labelText: 'Nazwisko'))),
              ]),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: _type,
                decoration: const InputDecoration(labelText: 'Rodzaj'),
                items: [for (final entry in performerTypes.entries) DropdownMenuItem(value: entry.key, child: Text(entry.value))],
                onChanged: (value) => setState(() => _type = value ?? 'musician'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _instruments,
                validator: (value) => splitInstruments(value ?? '').isEmpty ? 'Podaj co najmniej jeden instrument lub specjalizację' : null,
                decoration: const InputDecoration(
                  labelText: 'Instrumenty / specjalizacje',
                  hintText: 'np. skrzypce, altówka',
                  helperText: 'Oddziel przecinkami. Pierwszy to instrument główny.',
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _city,
                validator: (value) => (value ?? '').trim().isEmpty ? 'Podaj miasto' : null,
                decoration: const InputDecoration(labelText: 'Miasto', prefixIcon: Icon(Icons.place_outlined)),
              ),
              const SizedBox(height: 24),
              Text('Widoczność profilu', style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
              const SizedBox(height: 4),
              VisibilityPicker(value: _visibility, onChanged: (value) => setState(() => _visibility = value)),
              const SizedBox(height: 24),
              FilledButton(
                onPressed: _saving ? null : () => _finish(save: true),
                child: _saving
                    ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                    : const Text('Zapisz i przejdź dalej'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
