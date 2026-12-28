import 'package:karine_app/core/errors/result.dart';

/// Keeps the ID of a request until its outcome is certain.
///
/// A repeated request with the same content reuses the ID, so the server can
/// recognise it. [TRequest] needs value equality. A certain answer ends the operation (PDD-11 2.5).
final class PendingOperation<TRequest extends Object> {
  PendingOperation(this._newOperationId);

  final String Function() _newOperationId;
  ({TRequest request, String operationId})? _pending;

  Future<Result<T>> run<T>(
    TRequest request,
    Future<Result<T>> Function(String operationId) send,
  ) async {
    final current = _pending?.request == request
        ? _pending!
        : (request: request, operationId: _newOperationId());
    _pending = current;
    final result = await send(current.operationId);
    final isCertain = switch (result) {
      Success() => true,
      Failure(:final error) => !error.code.isOutcomeUnknown,
    };
    if (isCertain && _pending == current) {
      _pending = null;
    }
    return result;
  }

  void forget() => _pending = null;
}
