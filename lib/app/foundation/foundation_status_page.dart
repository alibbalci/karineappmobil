import 'package:flutter/material.dart';

final class FoundationStatusPage extends StatelessWidget {
  const FoundationStatusPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      backgroundColor: Color(0xFFFAF7EF),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            child: Padding(
              padding: EdgeInsets.all(18),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'Karine',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF1F3D2E),
                    ),
                  ),
                  SizedBox(height: 8),
                  Text(
                    'Kurulum aşaması\nYerel geliştirme',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 16, color: Color(0xFF1C3429)),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
