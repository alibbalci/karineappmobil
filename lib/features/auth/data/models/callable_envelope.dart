import 'package:karine_app/features/auth/domain/entities/app_config.dart';

const callableContractVersion = 1;

final _wireTime = RegExp(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$');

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
}) {
  final envelope = parseWireMap(response, const {
    'contractVersion',
    'operationId',
    'serverTime',
    'data',
  });
  if (envelope['contractVersion'] != callableContractVersion ||
      envelope['operationId'] != operationId ||
      !_isWireTime(envelope['serverTime'])) {
    throw const FormatException('callable envelope');
  }
  return parseWireMap(envelope['data'], null);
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

bool _isWireTime(Object? value) {
  if (value is! String || !_wireTime.hasMatch(value)) {
    return false;
  }
  // Parsing alone would accept 31 February by moving it into March.
  return DateTime.tryParse(value)?.toIso8601String() == value;
}
