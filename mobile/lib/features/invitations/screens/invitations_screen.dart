import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../../workforce/services/workforce_service.dart';
import '../../workforce/widgets/engagement_widgets.dart';
import '../models/invitation_model.dart';
import '../services/invitation_service.dart';

String _errorText(Object error) => error is ApiException ? error.message : error.toString().replaceFirst('Exception: ', '');

/// Komunikat dla linku zaproszenia: 404/422 to nieznany lub zniekształcony
/// token, 410 wygasłe, 409 przypięte do innego konta (tekst z backendu).
String _linkErrorText(Object error) {
  if (error is ApiException) {
    return switch (error.statusCode) {
      404 || 422 => 'Ten link zaproszenia jest nieprawidłowy. Poproś organizację o nowe zaproszenie.',
      410 => 'Zaproszenie wygasło. Poproś organizację o nowe.',
      _ => error.message,
    };
  }
  return _errorText(error);
}

Future<bool> respondToInvitation(BuildContext context, InvitationModel invitation, {required bool accept}) async {
  if (!accept) {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Odrzucić zaproszenie?'),
        content: Text(invitation.organization.name),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('Anuluj')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppTheme.danger),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Odrzuć'),
          ),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return false;
  }
  final service = context.read<InvitationService>();
  final workforce = context.read<WorkforceService>();
  try {
    if (accept) {
      await service.accept(invitation.id);
    } else {
      await service.decline(invitation.id);
    }
    if (!context.mounted) return true;
    showAppMessage(
      context,
      accept ? 'Dołączono do: ${invitation.organization.name}.' : 'Zaproszenie zostało odrzucone.',
    );
    if (accept) await workforce.loadAll();
    return true;
  } catch (error) {
    if (context.mounted) showAppMessage(context, _errorText(error), error: true);
    return false;
  }
}

/// Lista zaproszeń do organizacji oczekujących na decyzję wykonawcy.
class InvitationsScreen extends StatefulWidget {
  const InvitationsScreen({super.key});

  @override
  State<InvitationsScreen> createState() => _InvitationsScreenState();
}

class _InvitationsScreenState extends State<InvitationsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<InvitationService>().load();
    });
  }

  @override
  Widget build(BuildContext context) {
    final service = context.watch<InvitationService>();
    final rows = service.pending;
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(title: const Text('Zaproszenia')),
      body: RefreshIndicator(
        onRefresh: service.load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
          children: [
            if (service.loading && rows.isEmpty)
              const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
            else if (service.error != null && rows.isEmpty)
              EmptyState(icon: Icons.cloud_off_outlined, title: 'Nie udało się pobrać zaproszeń', message: service.error!)
            else if (rows.isEmpty)
              const EmptyState(
                icon: Icons.mail_outline,
                title: 'Brak zaproszeń',
                message: 'Gdy organizacja zaprosi Cię do zespołu, zaproszenie pojawi się tutaj i w powiadomieniach.',
              )
            else
              for (final row in rows)
                Padding(padding: const EdgeInsets.only(bottom: 12), child: InvitationCard(invitation: row)),
          ],
        ),
      ),
    );
  }
}

class InvitationCard extends StatelessWidget {
  final InvitationModel invitation;
  final VoidCallback? onResponded;

  const InvitationCard({super.key, required this.invitation, this.onResponded});

  ({String label, PillTone tone}) get _status => switch (invitation.status) {
    'accepted' => (label: 'Przyjęte', tone: PillTone.success),
    'declined' => (label: 'Odrzucone', tone: PillTone.neutral),
    'revoked' => (label: 'Wycofane przez organizację', tone: PillTone.danger),
    _ when invitation.isExpired => (label: 'Wygasło', tone: PillTone.neutral),
    _ => (label: 'Czeka na decyzję', tone: PillTone.warning),
  };

  @override
  Widget build(BuildContext context) {
    final organization = invitation.organization;
    final status = _status;
    return AppCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(color: AppTheme.primaryLight, borderRadius: BorderRadius.circular(12)),
                child: Icon(Icons.apartment_outlined, color: AppTheme.primary),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(organization.name, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
                    Text(
                      [organization.city, invitation.roleLabel].whereType<String>().join(' · '),
                      style: TextStyle(fontSize: 13, color: AppTheme.textSecondary),
                    ),
                  ],
                ),
              ),
              StatusPill(status.label, tone: status.tone),
            ],
          ),
          if (invitation.message?.isNotEmpty == true) ...[
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: AppTheme.surfaceLight, borderRadius: BorderRadius.circular(10)),
              child: Text('„${invitation.message!}”', style: TextStyle(fontSize: 13.5, color: AppTheme.textPrimary, fontStyle: FontStyle.italic)),
            ),
          ],
          if (invitation.expiresAt != null && invitation.isPending) ...[
            const SizedBox(height: 10),
            InfoLine(Icons.hourglass_bottom_rounded, 'Ważne do ${Fmt.date(invitation.expiresAt!)} (${Fmt.relative(invitation.expiresAt!)})'),
          ],
          if (invitation.isPending) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () async {
                      if (await respondToInvitation(context, invitation, accept: false)) onResponded?.call();
                    },
                    child: const Text('Odrzuć'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton(
                    onPressed: () async {
                      if (await respondToInvitation(context, invitation, accept: true)) onResponded?.call();
                    },
                    child: const Text('Przyjmij'),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// Ekran otwierany z linku `groupadmin://invite/{token}`: przypina zaproszenie
/// do konta (redeem) i pozwala je od razu przyjąć lub odrzucić.
class InvitationLinkScreen extends StatefulWidget {
  final String token;

  const InvitationLinkScreen({super.key, required this.token});

  @override
  State<InvitationLinkScreen> createState() => _InvitationLinkScreenState();
}

class _InvitationLinkScreenState extends State<InvitationLinkScreen> {
  late final Future<InvitationModel> _redeem = context.read<InvitationService>().redeem(widget.token);

  void _close() {
    final navigator = Navigator.of(context);
    if (navigator.canPop()) {
      navigator.pop();
    } else {
      context.go('/dashboard');
    }
  }

  @override
  Widget build(BuildContext context) {
    final service = context.watch<InvitationService>();
    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        title: const Text('Zaproszenie'),
        leading: IconButton(icon: const Icon(Icons.close), onPressed: _close),
      ),
      body: FutureBuilder<InvitationModel>(
        future: _redeem,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                EmptyState(
                  icon: Icons.link_off,
                  title: 'Nie można otworzyć zaproszenia',
                  message: _linkErrorText(snapshot.error!),
                ),
                const SizedBox(height: 12),
                FilledButton(onPressed: _close, child: const Text('Przejdź do aplikacji')),
              ],
            );
          }
          // Pokazujemy aktualny stan z serwisu (po przyjęciu/odrzuceniu).
          final invitation = service.invitations.firstWhere(
            (item) => item.id == snapshot.data!.id,
            orElse: () => snapshot.data!,
          );
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text(
                'Organizacja zaprasza Cię do zespołu',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: AppTheme.textPrimary),
              ),
              const SizedBox(height: 6),
              Text(
                'Po przyjęciu organizacja może wysyłać Ci propozycje angaży, umowy i nuty.',
                style: TextStyle(color: AppTheme.textSecondary, height: 1.4),
              ),
              const SizedBox(height: 16),
              InvitationCard(invitation: invitation),
              if (!invitation.isPending) ...[
                const SizedBox(height: 16),
                FilledButton(onPressed: _close, child: const Text('Gotowe')),
              ],
            ],
          );
        },
      ),
    );
  }
}

/// Baner na ekranie „Dziś”, gdy czekają zaproszenia do organizacji.
class InvitationsBanner extends StatelessWidget {
  final int count;

  const InvitationsBanner({super.key, required this.count});

  @override
  Widget build(BuildContext context) {
    return AppCard(
      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const InvitationsScreen())),
      borderColor: AppTheme.primary.withValues(alpha: 0.4),
      child: Row(
        children: [
          Badge(label: Text('$count'), child: Icon(Icons.mail_outline, color: AppTheme.primary)),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  count == 1 ? 'Masz zaproszenie do organizacji' : 'Zaproszenia do organizacji: $count',
                  style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.textPrimary),
                ),
                Text('Przyjmij, aby otrzymywać angaże i nuty', style: TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
              ],
            ),
          ),
          Icon(Icons.chevron_right, color: AppTheme.textSecondary),
        ],
      ),
    );
  }
}
