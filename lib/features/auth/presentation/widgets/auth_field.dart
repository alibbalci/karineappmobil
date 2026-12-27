import 'package:flutter/material.dart';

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
  });

  final String label;
  final TextEditingController controller;
  final String? hint;
  final String? helper;
  final bool isPassword;
  final TextInputType keyboardType;

  @override
  State<AuthField> createState() => _AuthFieldState();
}

final class _AuthFieldState extends State<AuthField> {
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
            obscureText: _obscured,
            autocorrect: false,
            enableSuggestions: false,
            // The preview must not offer to save or fill real credentials.
            autofillHints: null,
            style: textTheme.bodyLarge,
            decoration: InputDecoration(
              hintText: widget.hint,
              helperText: widget.helper,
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
