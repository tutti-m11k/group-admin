import 'package:flutter/material.dart';

import '../../../core/widgets/tab_placeholder.dart';

class ChatScreen extends StatelessWidget {
  const ChatScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const TabPlaceholder(
      icon: Icons.forum_outlined,
      title: 'Czat',
      message: 'Kanały sekcji, wydarzeń i czaty grupowe pojawią się tutaj.',
    );
  }
}

class ChatChannelScreen extends StatelessWidget {
  final int channelId;

  const ChatChannelScreen({super.key, required this.channelId});

  @override
  Widget build(BuildContext context) {
    return const LinkPlaceholderScreen(
      title: 'Czat',
      icon: Icons.forum_outlined,
      message: 'Tu zobaczysz wiadomości kanału.',
    );
  }
}
