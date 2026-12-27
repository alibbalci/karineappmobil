import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/karine_brand.dart';

/// Header, optional logo banner and a single scroll area (PDD-05 9.1).
///
/// [title] is the page heading, or the header text with [showBackHeader].
final class AuthLayout extends StatelessWidget {
  const AuthLayout({
    super.key,
    required this.title,
    required this.child,
    this.showBanner = true,
    this.showBackHeader = false,
  });

  final String title;
  final Widget child;
  final bool showBanner;
  final bool showBackHeader;

  @override
  Widget build(BuildContext context) {
    final isNarrow = MediaQuery.sizeOf(context).width < 360;
    final margin = isNarrow ? 16.0 : 18.0;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        body: SafeArea(
          child: Column(
            children: [
              ConstrainedBox(
                constraints: BoxConstraints(minHeight: isNarrow ? 64 : 72),
                child: Padding(
                  padding: EdgeInsets.symmetric(horizontal: margin),
                  child: showBackHeader
                      ? _BackHeader(title: title)
                      : const Align(
                          alignment: Alignment.centerLeft,
                          heightFactor: 1,
                          child: KarineBrand(),
                        ),
                ),
              ),
              Expanded(
                child: SingleChildScrollView(
                  padding: EdgeInsets.fromLTRB(
                    margin,
                    isNarrow ? 6 : 9,
                    margin,
                    24,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (showBanner) ...[
                        const _LogoBanner(),
                        const SizedBox(height: 24),
                      ],
                      if (!showBackHeader) ...[
                        Semantics(
                          header: true,
                          child: Text(
                            title,
                            style: Theme.of(context).textTheme.headlineMedium,
                          ),
                        ),
                        const SizedBox(height: 20),
                      ],
                      child,
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

final class _BackHeader extends StatelessWidget {
  const _BackHeader({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        IconButton(
          onPressed: () =>
              context.canPop() ? context.pop() : context.goNamed('ui-auth-002'),
          style: IconButton.styleFrom(
            fixedSize: const Size.square(48),
            backgroundColor: KarineColors.surface,
            foregroundColor: KarineColors.onSurface,
            side: const BorderSide(color: KarineColors.outline),
          ),
          icon: const Icon(Icons.arrow_back_rounded, semanticLabel: 'Geri'),
        ),
        Expanded(
          child: Text(
            title,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        SizedBox(
          width: 48,
          child: Center(
            child: SvgPicture.asset(
              'assets/brand/mark-small-light.svg',
              width: 30,
              height: 30,
              fit: BoxFit.contain,
              excludeFromSemantics: true,
            ),
          ),
        ),
      ],
    );
  }
}

final class _LogoBanner extends StatelessWidget {
  const _LogoBanner();

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(minHeight: 164),
      padding: const EdgeInsets.all(18),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const RadialGradient(
          center: Alignment(0.56, -0.4),
          radius: 2,
          colors: [KarineColors.bannerGlow, KarineColors.primary],
          stops: [0, 0.65],
        ),
      ),
      child: SvgPicture.asset(
        'assets/brand/mark-full-dark.svg',
        width: 128,
        height: 128,
        fit: BoxFit.contain,
        excludeFromSemantics: true,
      ),
    );
  }
}

/// The result of an operation, announced when it appears.
final class AuthNotice extends StatelessWidget {
  const AuthNotice({super.key, required this.text, this.isError = false});

  final String text;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Semantics(
        liveRegion: true,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: isError
                ? KarineColors.errorSurface
                : KarineColors.successSurface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: isError
                  ? KarineColors.errorOutline
                  : KarineColors.successOutline,
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                color: isError
                    ? KarineColors.errorText
                    : KarineColors.successText,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
