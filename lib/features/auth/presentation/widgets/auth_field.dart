import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// A labelled text field; password fields own their visibility state.
final class AuthField extends StatefulWidget {
  const AuthField({
    super.key,
    required this.label,
    required this.controller,
    this.hint,
    this.helper,
    this.isPassword = false,
    this.keyboardType = TextInputType.text,
    this.errorText,
    this.isPending = false,
    this.onChanged,
  });

  final String label;
  final TextEditingController controller;
  final String? hint;
  final String? helper;
  final bool isPassword;
  final TextInputType keyboardType;
  final String? errorText;

  /// Keeps the value readable but fixed while its request runs.
  final bool isPending;
  final ValueChanged<String>? onChanged;

  @override
  State<AuthField> createState() => _AuthFieldState();
}

final class _AuthFieldState extends State<AuthField> {
  static const _errorBorder = OutlineInputBorder(
    borderRadius: BorderRadius.all(Radius.circular(12)),
    borderSide: BorderSide(color: KarineColors.error, width: 2),
  );

  late bool _obscured = widget.isPassword;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // The field below carries the same label for screen readers.
        ExcludeSemantics(
          child: Text(widget.label, style: textTheme.labelMedium),
        ),
        const SizedBox(height: 8),
        Semantics(
          label: widget.label,
          child: TextField(
            controller: widget.controller,
            keyboardType: widget.keyboardType,
            readOnly: widget.isPending,
            onChanged: widget.onChanged,
            obscureText: _obscured,
            autocorrect: false,
            enableSuggestions: false,
            // The app offers no saving or filling of credentials.
            autofillHints: null,
            style: textTheme.bodyLarge,
            decoration: InputDecoration(
              hintText: widget.hint,
              helperText: widget.helper,
              errorText: widget.errorText,
              errorMaxLines: 4,
              errorBorder: _errorBorder,
              focusedErrorBorder: _errorBorder,
              suffixIcon: widget.isPassword
                  ? IconButton(
                      onPressed: () => setState(() => _obscured = !_obscured),
                      icon: Icon(
                        _obscured
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
                        semanticLabel: _obscured
                            ? 'Şifreyi göster'
                            : 'Şifreyi gizle',
                      ),
                    )
                  : null,
            ),
          ),
        ),
      ],
    );
  }
}
