import 'package:karine_app/core/config/client_build.dart';

const callableContractVersion = 1;

final _wireTime = RegExp(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$');
final _uuid = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
);

/// The request envelope of PDD-11 2.2; [operationId] is null for a read.
Map<String, Object?> callableRequest({
  required String? operationId,
  required ClientBuild client,
  required Map<String, Object?> payload,
}) => {
  'contractVersion': callableContractVersion,
  'operationId': operationId,
  'client': {
    'platform': switch (client.platform) {
      ClientPlatform.android => 'ANDROID',
      ClientPlatform.ios => 'IOS',
    },
    'buildNumber': client.buildNumber,
  },
  'payload': payload,
};

/// Returns `data` of a valid success envelope (PDD-11 2.3).
///
/// Throws [FormatException] for anything else, including the answer to
/// another operation.
Map<String, Object?> parseCallableData(
  Object? response, {
  required String? operationId,
}) => parseTimedCallableData(response, operationId: operationId).data;

/// Like [parseCallableData], with the server's clock at the answer.
({Map<String, Object?> data, DateTime serverTime}) parseTimedCallableData(
  Object? response, {
  required String? operationId,
}) {
  final envelope = parseWireMap(response, const {
    'contractVersion',
    'operationId',
    'serverTime',
    'data',
  });
  if (envelope['contractVersion'] != callableContractVersion ||
      envelope['operationId'] != operationId) {
    throw const FormatException('callable envelope');
  }
  return (
    data: parseWireMap(envelope['data'], null),
    serverTime: parseWireTime(envelope['serverTime']),
  );
}

/// Copies a wire map; with [keys] it must hold exactly those keys.
Map<String, Object?> parseWireMap(Object? value, Set<String>? keys) {
  if (value is! Map) {
    throw const FormatException('wire map');
  }
  final map = <String, Object?>{};
  for (final MapEntry<Object?, Object?>(:key, :value) in value.entries) {
    if (key is! String) {
      throw const FormatException('wire key');
    }
    map[key] = value;
  }
  if (keys != null &&
      (map.length != keys.length || !keys.every(map.containsKey))) {
    throw const FormatException('wire fields');
  }
  return map;
}

/// A UTC time with milliseconds, the only form the backend sends.
DateTime parseWireTime(Object? value) {
  final time = value is String && _wireTime.hasMatch(value)
      ? DateTime.tryParse(value)
      : null;
  // Parsing alone would accept 31 February by moving it into March.
  if (time == null || time.toIso8601String() != value) {
    throw const FormatException('wire time');
  }
  return time;
}

/// Whether [value] is a UUID v4 as the backend writes it.
bool isWireUuid(Object? value) => value is String && _uuid.hasMatch(value);
