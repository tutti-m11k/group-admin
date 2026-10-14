import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../../core/services/auth_service.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../../invitations/screens/invitations_screen.dart';
import '../../invitations/services/invitation_service.dart';
import '../../settings/screens/settings_screen.dart';
import '../../workforce/models/profile_options.dart';
import '../../workforce/models/workforce_models.dart';
import '../../workforce/services/workforce_service.dart';
import '../../workforce/widgets/engagement_widgets.dart';
import '../../workforce/widgets/visibility_picker.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final service = context.watch<WorkforceService>();
    final auth = context.watch<AuthService>();
    final profile = service.profile;
    final name = profile == null
        ? (auth.currentUser?.email ?? 'Twój profil')
        : (profile.stageName ?? [profile.firstName, profile.lastName].whereType<String>().join(' '));
    final initials = name.trim().split(RegExp(r'\s+')).where((part) => part.isNotEmpty).take(2).map((part) => part[0].toUpperCase()).join();
    final billingDone = service.billingProfile != null;
    final consentsDone = service.consents?['terms_accepted_at'] != null && service.consents?['privacy_accepted_at'] != null;
    final invitationCount = context.watch<InvitationService>().pendingCount;

    void push(Widget page) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => page));

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
      children: [
        AppCard(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 60,
                    height: 60,
                    decoration: BoxDecoration(color: AppTheme.primaryLight, borderRadius: BorderRadius.circular(18)),
                    alignment: Alignment.center,
                    child: Text(initials.isEmpty ? '?' : initials, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: AppTheme.primary)),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(name, style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: AppTheme.textPrimary)),
                        Text(
                          profile == null
                              ? 'Wizytówka nieuzupełniona'
                              : [performerTypes[profile.performerType], profile.city].whereType<String>().join(' · '),
                          style: TextStyle(fontSize: 13.5, color: AppTheme.textSecondary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              if (profile != null) ...[
                const SizedBox(height: 14),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final item in profile.instruments)
                      StatusPill(item.name, tone: item.isPrimary ? PillTone.info : PillTone.neutral),
                    StatusPill('od ${Fmt.money(profile.minRate, profile.currency)}', tone: PillTone.success),
                  ],
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 20),
        const SectionHeader(title: 'Mój profil wykonawcy'),
        _MenuGroup(children: [
          _MenuRow(
            icon: Icons.badge_outlined,
            title: 'Wizytówka zawodowa',
            subtitle: 'Instrumenty, miasto, stawka, bio',
            status: profile == null ? const StatusPill('Uzupełnij', tone: PillTone.warning) : null,
            onTap: () => push(const _ProfileFormPage()),
          ),
          _MenuRow(
            icon: Icons.lock_outline,
            title: 'Dane rozliczeniowe',
            subtitle: 'Szyfrowane, widoczne po potwierdzeniu angażu',
            status: billingDone ? const StatusPill('Gotowe', tone: PillTone.success) : const StatusPill('Brak', tone: PillTone.warning),
            onTap: () => push(const _BillingFormPage()),
          ),
          _MenuRow(
            icon: Icons.verified_user_outlined,
            title: 'Zgody i prywatność',
            subtitle: 'Regulamin, polityka prywatności, marketing',
            status: consentsDone ? const StatusPill('Gotowe', tone: PillTone.success) : const StatusPill('Wymagane', tone: PillTone.warning),
            onTap: () => push(const _ConsentsPage()),
          ),
        ]),
        const SizedBox(height: 20),
        const SectionHeader(title: 'Organizacje'),
        _MenuGroup(children: [
          _MenuRow(
            icon: Icons.mail_outline,
            title: 'Zaproszenia',
            subtitle: 'Dołącz do zespołów, które Cię zapraszają',
            status: invitationCount > 0 ? StatusPill('$invitationCount', tone: PillTone.warning) : null,
            onTap: () => push(const InvitationsScreen()),
          ),
        ]),
        const SizedBox(height: 20),
        const SectionHeader(title: 'Konto'),
        _MenuGroup(children: [
          _MenuRow(
            icon: Icons.download_outlined,
            title: 'Eksport moich danych',
            subtitle: 'Kopia danych konta w formacie JSON',
            onTap: () async {
              try {
                final data = await service.exportPersonalData();
                await Clipboard.setData(ClipboardData(text: data));
                if (context.mounted) showAppMessage(context, 'Eksport danych skopiowano do schowka.');
              } catch (error) {
                if (context.mounted) showAppMessage(context, error.toString(), error: true);
              }
            },
          ),
          _MenuRow(
            icon: Icons.settings_outlined,
            title: 'Ustawienia konta',
            subtitle: 'Wygląd, hasło, wylogowanie',
            onTap: () => push(const SettingsScreen()),
          ),
        ]),
      ],
    );
  }
}

class _MenuGroup extends StatelessWidget {
  final List<Widget> children;

  const _MenuGroup({required this.children});

  @override
  Widget build(BuildContext context) {
    return AppCard(
      padding: EdgeInsets.zero,
      child: Column(
        children: [
          for (var index = 0; index < children.length; index++) ...[
            if (index > 0) Divider(height: 1, indent: 60, color: AppTheme.cardBorderColor),
            children[index],
          ],
        ],
      ),
    );
  }
}

class _MenuRow extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Widget? status;
  final VoidCallback onTap;

  const _MenuRow({required this.icon, required this.title, required this.subtitle, this.status, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return ListTile(
      onTap: onTap,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      leading: Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(color: AppTheme.surfaceLight, borderRadius: BorderRadius.circular(10)),
        child: Icon(icon, size: 20, color: AppTheme.textPrimary),
      ),
      title: Text(title, style: TextStyle(fontWeight: FontWeight.w600, color: AppTheme.textPrimary)),
      subtitle: Text(subtitle, style: TextStyle(fontSize: 12.5, color: AppTheme.textSecondary)),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          ?status,
          const SizedBox(width: 4),
          Icon(Icons.chevron_right, color: AppTheme.textSecondary),
        ],
      ),
    );
  }
}

/// Wspólny szkielet ekranu edycji z przyciskiem zapisu na dole.
class _FormPage extends StatelessWidget {
  final String title;
  final String? intro;
  final List<Widget> children;
  final String saveLabel;
  final Future<void> Function() onSave;

  const _FormPage({required this.title, this.intro, required this.children, required this.saveLabel, required this.onSave});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
        children: [
          if (intro != null) ...[
            Text(intro!, style: TextStyle(color: AppTheme.textSecondary, height: 1.4)),
            const SizedBox(height: 16),
          ],
          ...children,
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
          child: FilledButton(
            onPressed: () async {
              try {
                await onSave();
                if (context.mounted) {
                  showAppMessage(context, 'Zapisano zmiany.');
                  Navigator.of(context).pop();
                }
              } catch (error) {
                if (context.mounted) showAppMessage(context, error.toString().replaceFirst('Exception: ', ''), error: true);
              }
            },
            child: Text(saveLabel),
          ),
        ),
      ),
    );
  }
}

const _gap = SizedBox(height: 12);

class _ProfileFormPage extends StatefulWidget {
  const _ProfileFormPage();

  @override
  State<_ProfileFormPage> createState() => _ProfileFormPageState();
}

class _ProfileFormPageState extends State<_ProfileFormPage> {
  late final PerformerProfileModel? _current = context.read<WorkforceService>().profile;
  late final _stageName = TextEditingController(text: _current?.stageName);
  late final _firstName = TextEditingController(text: _current?.firstName);
  late final _lastName = TextEditingController(text: _current?.lastName);
  late final _instruments = TextEditingController(text: _current?.instruments.map((item) => item.name).join(', '));
  late final _city = TextEditingController(text: _current?.city);
  late final _radius = TextEditingController(text: _current?.travelRadiusKm?.toString());
  late final _rate = TextEditingController(text: _current?.minRate?.toStringAsFixed(0));
  late final _phone = TextEditingController(text: _current?.phone);
  late final _bio = TextEditingController(text: _current?.bio);
  late String _type = _current?.performerType ?? 'musician';
  late String _visibility = _current?.visibility ?? 'public';

  @override
  void dispose() {
    for (final controller in [_stageName, _firstName, _lastName, _instruments, _city, _radius, _rate, _phone, _bio]) {
      controller.dispose();
    }
    super.dispose();
  }

  String? _value(TextEditingController controller) => controller.text.trim().isEmpty ? null : controller.text.trim();

  Future<void> _save() async {
    final names = splitInstruments(_instruments.text);
    await context.read<WorkforceService>().saveProfile(
      PerformerProfileModel(
        id: _current?.id,
        stageName: _value(_stageName),
        firstName: _value(_firstName),
        lastName: _value(_lastName),
        performerType: _type,
        city: _value(_city),
        travelRadiusKm: int.tryParse(_radius.text.trim()),
        minRate: double.tryParse(_rate.text.replaceAll(',', '.')),
        phone: _value(_phone),
        bio: _value(_bio),
        visibility: _visibility,
        instruments: [
          for (var index = 0; index < names.length; index++) InstrumentModel(name: names[index], isPrimary: index == 0),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return _FormPage(
      title: 'Wizytówka zawodowa',
      intro: 'Na podstawie wizytówki organizatorzy wyszukują wykonawców do składu.',
      saveLabel: 'Zapisz wizytówkę',
      onSave: _save,
      children: [
        TextField(controller: _stageName, decoration: const InputDecoration(labelText: 'Nazwa sceniczna')),
        _gap,
        Row(children: [
          Expanded(child: TextField(controller: _firstName, decoration: const InputDecoration(labelText: 'Imię'))),
          const SizedBox(width: 10),
          Expanded(child: TextField(controller: _lastName, decoration: const InputDecoration(labelText: 'Nazwisko'))),
        ]),
        _gap,
        DropdownButtonFormField<String>(
          initialValue: _type,
          decoration: const InputDecoration(labelText: 'Rodzaj'),
          items: [for (final entry in performerTypes.entries) DropdownMenuItem(value: entry.key, child: Text(entry.value))],
          onChanged: (value) => setState(() => _type = value ?? 'musician'),
        ),
        _gap,
        TextField(
          controller: _instruments,
          decoration: const InputDecoration(labelText: 'Instrumenty / specjalizacje', helperText: 'Oddziel przecinkami — pierwszy to instrument główny'),
        ),
        _gap,
        Row(children: [
          Expanded(child: TextField(controller: _city, decoration: const InputDecoration(labelText: 'Miasto'))),
          const SizedBox(width: 10),
          Expanded(child: TextField(controller: _radius, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Dojazd (km)'))),
        ]),
        _gap,
        Row(children: [
          Expanded(child: TextField(controller: _rate, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Stawka od (PLN)'))),
          const SizedBox(width: 10),
          Expanded(child: TextField(controller: _phone, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Telefon'))),
        ]),
        _gap,
        TextField(controller: _bio, minLines: 4, maxLines: 8, decoration: const InputDecoration(labelText: 'Doświadczenie i repertuar', alignLabelWithHint: true)),
        const SizedBox(height: 16),
        Text('Widoczność profilu', style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
        VisibilityPicker(value: _visibility, onChanged: (value) => setState(() => _visibility = value)),
      ],
    );
  }
}

class _BillingFormPage extends StatefulWidget {
  const _BillingFormPage();

  @override
  State<_BillingFormPage> createState() => _BillingFormPageState();
}

class _BillingFormPageState extends State<_BillingFormPage> {
  late final Map<String, dynamic>? _billing = context.read<WorkforceService>().billingProfile;
  late String _settlement = _billing?['settlement_type'] as String? ?? 'individual';
  late final _name = TextEditingController(text: _billing?['legal_name'] as String?);
  late final _taxId = TextEditingController(text: _billing?['tax_id'] as String?);
  late final _address = TextEditingController(text: _billing?['billing_address'] as String?);
  late final _iban = TextEditingController(text: _billing?['iban'] as String?);

  @override
  void dispose() {
    for (final controller in [_name, _taxId, _address, _iban]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (_name.text.trim().length < 2 || _address.text.trim().length < 5) {
      throw Exception('Uzupełnij nazwę rozliczeniową i adres.');
    }
    await context.read<WorkforceService>().saveBillingProfile({
      'settlement_type': _settlement,
      'legal_name': _name.text.trim(),
      'tax_id': _taxId.text.trim().isEmpty ? null : _taxId.text.trim(),
      'billing_address': _address.text.trim(),
      'iban': _iban.text.trim().isEmpty ? null : _iban.text.trim(),
    });
  }

  @override
  Widget build(BuildContext context) {
    return _FormPage(
      title: 'Dane rozliczeniowe',
      intro: 'Dane są szyfrowane. Organizator widzi je dopiero po potwierdzeniu angażu, a każde wyświetlenie trafia do historii.',
      saveLabel: 'Zapisz dane',
      onSave: _save,
      children: [
        SegmentedButton<String>(
          segments: const [
            ButtonSegment(value: 'individual', label: Text('Osoba fizyczna')),
            ButtonSegment(value: 'business', label: Text('Działalność')),
          ],
          selected: {_settlement},
          onSelectionChanged: (value) => setState(() => _settlement = value.first),
        ),
        const SizedBox(height: 16),
        TextField(controller: _name, decoration: InputDecoration(labelText: _settlement == 'business' ? 'Nazwa firmy' : 'Imię i nazwisko')),
        _gap,
        TextField(controller: _taxId, decoration: InputDecoration(labelText: _settlement == 'business' ? 'NIP' : 'NIP (opcjonalnie)')),
        _gap,
        TextField(controller: _address, minLines: 2, maxLines: 3, decoration: const InputDecoration(labelText: 'Adres rozliczeniowy', alignLabelWithHint: true)),
        _gap,
        TextField(controller: _iban, decoration: const InputDecoration(labelText: 'Numer rachunku IBAN')),
      ],
    );
  }
}

class _ConsentsPage extends StatefulWidget {
  const _ConsentsPage();

  @override
  State<_ConsentsPage> createState() => _ConsentsPageState();
}

class _ConsentsPageState extends State<_ConsentsPage> {
  late final Map<String, dynamic>? _consents = context.read<WorkforceService>().consents;
  late bool _terms = _consents?['terms_accepted_at'] != null;
  late bool _privacy = _consents?['privacy_accepted_at'] != null;
  late bool _marketing = _consents?['marketing_consent'] as bool? ?? false;

  @override
  Widget build(BuildContext context) {
    Widget tile(String title, String subtitle, bool value, ValueChanged<bool> onChanged) => SwitchListTile(
      contentPadding: EdgeInsets.zero,
      value: value,
      onChanged: onChanged,
      title: Text(title, style: TextStyle(fontWeight: FontWeight.w600, color: AppTheme.textPrimary)),
      subtitle: Text(subtitle, style: TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
    );
    return _FormPage(
      title: 'Zgody i prywatność',
      saveLabel: 'Zapisz zgody',
      onSave: () => context.read<WorkforceService>().saveConsents({
        'terms_accepted': _terms,
        'terms_version': 'mvp-1',
        'privacy_accepted': _privacy,
        'privacy_version': 'mvp-1',
        'marketing_consent': _marketing,
      }),
      children: [
        tile('Regulamin usługi', 'Wymagane do przyjmowania angaży', _terms, (value) => setState(() => _terms = value)),
        tile('Polityka prywatności', 'Wymagane — zasady przetwarzania danych', _privacy, (value) => setState(() => _privacy = value)),
        tile('Informacje marketingowe', 'Opcjonalne — nowości i oferty', _marketing, (value) => setState(() => _marketing = value)),
      ],
    );
  }
}
