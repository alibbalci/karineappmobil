import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'package:karine_app/shared/widgets/karine_brand.dart';

/// The temporary protected entry; the Home task replaces it.
final class HomeEntryPage extends StatelessWidget {
  const HomeEntryPage({super.key, required this.onSignOut});

  final VoidCallback? onSignOut;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(18, 18, 18, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Align(
                  alignment: Alignment.centerLeft,
                  child: KarineBrand(),
                ),
                const SizedBox(height: 32),
                Semantics(
                  header: true,
                  child: Text('Hoş geldin', style: textTheme.headlineMedium),
                ),
                const SizedBox(height: 12),
                Text('Karine hesabın hazır.', style: textTheme.bodyLarge),
                const SizedBox(height: 24),
                FilledButton(
                  onPressed: onSignOut,
                  child: const Text('Oturumu kapat'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
