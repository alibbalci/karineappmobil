import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_core/firebase_core.dart';

/// The raw `getHomeOverview` call of one app instance.
final class HomeRemoteDataSource {
  HomeRemoteDataSource(FirebaseApp app)
    : _functions = FirebaseFunctions.instanceFor(
        app: app,
        region: 'us-central1',
      );

  static const _timeout = Duration(seconds: 10);

  final FirebaseFunctions _functions;

  Future<Object?> getHomeOverview(Map<String, Object?> request) async {
    final callable = _functions.httpsCallable(
      'getHomeOverview',
      options: HttpsCallableOptions(timeout: _timeout),
    );
    final result = await callable.call<Object?>(request);
    return result.data;
  }
}
