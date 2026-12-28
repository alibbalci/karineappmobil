String _twoDigits(int value) => value.toString().padLeft(2, '0');

/// dd.MM.yyyy HH:mm in Istanbul, which has been UTC+3 all year since 2016.
String istanbulDateTimeText(DateTime time) {
  final local = time.toUtc().add(const Duration(hours: 3));
  return '${dateText(local)} '
      '${_twoDigits(local.hour)}:${_twoDigits(local.minute)}';
}

/// dd.MM.yyyy of the calendar day that [date] already names.
String dateText(DateTime date) =>
    '${_twoDigits(date.day)}.${_twoDigits(date.month)}.${date.year}';
