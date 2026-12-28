import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';

/// The safe Turkish text of a failure; it never carries server details.
String practiceFailureText(AppFailure failure) => switch (failure.code) {
  AppErrorCode.networkUnavailable ||
  AppErrorCode.timeout => 'Devam etmek için internete bağlan.',
  AppErrorCode.noEligibleQuestions =>
    'Bu kapsamda henüz çözülebilecek soru yok.',
  AppErrorCode.activePracticeExists => 'Devam eden bir oturumun var.',
  AppErrorCode.contentWithdrawn =>
    'Bu soru değerlendirme dışı bırakıldı. Güncel oturumu yenile.',
  AppErrorCode.accessDenied ||
  AppErrorCode.resourceNotFound => 'Bu içeriğe artık ulaşılamıyor.',
  AppErrorCode.rateLimited =>
    'Kısa sürede çok fazla deneme yapıldı. Biraz sonra tekrar dene.',
  _ => 'İşlem tamamlanamadı. Lütfen tekrar dene.',
};
