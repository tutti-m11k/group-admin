# Group Admin — aplikacja mobilna (Flutter)

Aplikacja wykonawcy: angaże, plan dnia, umowy, zaproszenia do organizacji i nuty.

## Uruchomienie lokalne

```bash
flutter pub get
flutter run --dart-define=API_BASE_URL=http://localhost:8100   # iOS Simulator
# emulator Android: --dart-define=API_BASE_URL=http://10.0.2.2:8100
```

Testy: `flutter analyze`, `flutter test`. E2E na koncie demo (API z seedem scenariuszy):

```bash
flutter drive --driver=test_driver/integration_test.dart \
  --target=integration_test/demo_flow_test.dart \
  --dart-define=API_BASE_URL=http://localhost:8100 -d <symulator>
```

## Linki zaproszeń

Zaproszenie do organizacji otwiera ekran `/invite/{token}` w aplikacji. Obsługiwane są:

- `groupadmin://invite/{token}` (custom scheme, działa zawsze),
- `https://<domena>/zaproszenie/{token}` (Universal Links / App Links, tylko po ustawieniu domeny).

Domena produkcyjna nie jest jeszcze ustalona, dlatego jest parametrem buildu. Bez niej
aplikacja buduje się jak dotąd (bez associated domains i bez weryfikowanego filtra).
Plik weryfikacyjny serwuje landing: `/.well-known/apple-app-site-association` (iOS)
i `/.well-known/assetlinks.json` (Android), na podstawie zmiennych `APPLE_TEAM_ID`,
`IOS_BUNDLE_ID=com.FullStag.GroupAdmin`, `ANDROID_PACKAGE_NAME` i `ANDROID_SHA256_CERT_FINGERPRINTS`.

### iOS (Universal Links)

Ustaw domenę jednym ze sposobów:

```bash
# plik lokalny poza repo (jest w ios/.gitignore)
echo 'APP_LINKS_DOMAIN = app.groupadmin.pl' > ios/Flutter/AppLinks.local.xcconfig
# albo jednorazowo przy buildzie
APP_LINKS_DOMAIN=app.groupadmin.pl flutter build ipa
```

`ios/Flutter/AppLinks.xcconfig` wybiera wtedy `Runner/RunnerAppLinks.entitlements`
(z `com.apple.developer.associated-domains = applinks:<domena>`) zamiast `Runner.entitlements`.
Capability **Associated Domains** musi być włączona dla App ID `com.FullStag.GroupAdmin`
w Apple Developer, a `APPLE_TEAM_ID` na landingu musi zgadzać się z zespołem podpisującym.
Sprawdzenie: `xcodebuild -workspace ios/Runner.xcworkspace -scheme Runner -showBuildSettings | grep CODE_SIGN_ENTITLEMENTS`.

### Android (App Links)

Domena to gradle property `appLinksDomain`:

```bash
# w android/gradle.properties albo ~/.gradle/gradle.properties
appLinksDomain=app.groupadmin.pl
# albo zmienną środowiskową przy buildzie
ORG_GRADLE_PROJECT_appLinksDomain=app.groupadmin.pl flutter build appbundle
```

Manifest dostaje wtedy filtr `android:autoVerify="true"` dla
`https://<domena>/zaproszenie/`. Fingerprint SHA-256 w `assetlinks.json` musi pochodzić
z klucza, którym podpisana jest instalowana aplikacja. **Przy Play App Signing weź go
z Play Console (Test and release → App integrity → App signing key certificate)**,
a nie z lokalnego keystore'a uploadu. Weryfikacja na urządzeniu:
`adb shell pm get-app-links com.FullStag.GroupAdmin`.
