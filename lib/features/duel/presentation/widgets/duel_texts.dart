import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';

const _months = [
  ...['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran'],
  ...['Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
];

/// Used when the opponent's name is not known any more.
const unknownOpponent = 'Karşı taraf';

/// The time in Istanbul, which has been UTC+3 all year since 2016.
String istanbulTimeText(DateTime time) {
  final local = time.toUtc().add(const Duration(hours: 3));
  String twoDigits(int value) => value.toString().padLeft(2, '0');
  return '${local.day} ${_months[local.month - 1]} ${local.year} '
      '${twoDigits(local.hour)}.${twoDigits(local.minute)}';
}

/// The safe Turkish text of a failure; it never carries server details.
String duelFailureText(AppFailure failure) => switch (failure.code) {
  AppErrorCode.networkUnavailable || AppErrorCode.timeout =>
    'İnternet bağlantısı yok. Gösterilen bilgiler güncel olmayabilir.',
  AppErrorCode.opponentUnavailable =>
    'Bu kullanıcıyla şu anda düello başlatılamıyor.',
  AppErrorCode.duplicateDuel => 'Bu kullanıcıyla süren bir düellon zaten var.',
  AppErrorCode.friendlyLimitReached =>
    '3 aktif arkadaş düellon var. '
        'Biri tamamlanınca yenisine başlayabilirsin.',
  AppErrorCode.noDuelQuestions =>
    'Bu derste düello için en az 5 uygun soru gerekli.',
  AppErrorCode.leagueMembershipPending =>
    'Lig grubun hazırlanıyor. Biraz sonra tekrar dene.',
  AppErrorCode.activeRankedExists => 'Süren bir lig düellon var.',
  AppErrorCode.queueAlreadyWaiting => 'Zaten bir rakip arıyorsun.',
  AppErrorCode.queueAlreadyMatched => 'Rakip bulundu.',
  AppErrorCode.invitationExpired => 'Davetin süresi doldu.',
  AppErrorCode.invalidState => 'Düellonun durumu değişti. Güncel hâli burada.',
  AppErrorCode.accessDenied ||
  AppErrorCode.resourceNotFound => 'Bu içeriğe artık ulaşılamıyor.',
  AppErrorCode.maintenance => 'Bakım çalışması sırasında bu işlem yapılamıyor.',
  AppErrorCode.rateLimited => switch (failure.retryAfterSeconds) {
    final seconds? when seconds > 60 =>
      'Kısa sürede çok fazla deneme yapıldı. '
          '${(seconds / 60).ceil()} dakika sonra tekrar dene.',
    final seconds? =>
      'Kısa sürede çok fazla deneme yapıldı. '
          '$seconds saniye sonra tekrar dene.',
    null => 'Kısa sürede çok fazla deneme yapıldı. Biraz sonra tekrar dene.',
  },
  _ => 'İşlem tamamlanamadı. Lütfen tekrar dene.',
};

String playerTitleText(PlayerTitle title) => switch (title) {
  PlayerTitle.trainee => 'Stajyer',
  PlayerTitle.lawyer => 'Avukat',
  PlayerTitle.seniorLawyer => 'Kıdemli Avukat',
  PlayerTitle.judge => 'Hâkim',
};

/// Where the viewer stands; the opponent's progress is not told.
String ownProgressText(DuelItem item) => switch (item.ownProgress) {
  DuelProgress.notStarted => 'Henüz başlamadın',
  DuelProgress.inProgress => 'Soruların devam ediyor',
  DuelProgress.completed => 'Karşı taraf bekleniyor',
};

/// Until when the invitation or the duel runs.
String deadlineText(DuelItem item) => switch (item.completionDeadlineAt) {
  final deadline? => 'Çözüm için son tarih: ${istanbulTimeText(deadline)}',
  // Only an invitation has no such time yet.
  null =>
    'Kabul için son tarih: ${istanbulTimeText(item.invitationExpiresAt!)}',
};

String duelTypeText(DuelType type) => switch (type) {
  DuelType.friendly => 'Arkadaş düellosu',
  DuelType.ranked => 'Lig düellosu',
};

String verdictText(DuelOutcome? outcome, DuelResolution? resolution) =>
    switch ((outcome, resolution)) {
      (DuelOutcome.win, DuelResolution.forfeit) => 'Hükmen kazandın',
      (DuelOutcome.loss, DuelResolution.forfeit) => 'Hükmen kaybettin',
      (DuelOutcome.win, _) => 'Lehine karar!',
      (DuelOutcome.draw, _) => 'Uzlaşma',
      (DuelOutcome.loss, _) => 'Aleyhine karar',
      (null, _) => 'Düello iptal edildi',
    };

String cancellationText(DuelCancellation reason) => switch (reason) {
  DuelCancellation.inviteRejected => 'Davet reddedildi.',
  DuelCancellation.inviteWithdrawn => 'Davet geri çekildi.',
  DuelCancellation.inviteExpired => 'Davetin süresi doldu.',
  DuelCancellation.bothIncomplete =>
    'İki taraf da süresi içinde düelloyu tamamlamadı.',
  DuelCancellation.contentWithdrawn =>
    'Bir soru geri çekildiği için düello değerlendirilmedi.',
  // The other account's state is private.
  DuelCancellation.accountSuspended ||
  DuelCancellation.accountDeleted => 'Düello tamamlanamadı.',
};
