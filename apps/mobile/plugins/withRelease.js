const { withAppBuildGradle, withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

// O build de desenvolvimento continua usando a chave de teste. A release exige chave própria.
function configureSigning(source) {
  if (source.includes('// StayOn release signing')) return source;
  const debugRelease = /(release\s*\{(?:\s*\/\/[^\n]*\n)*\s*)signingConfig signingConfigs\.debug/;
  if (!source.includes('signingConfigs {') || !debugRelease.test(source)) {
    throw new Error('Revise a assinatura do template Android antes de publicar.');
  }
  return source.replace(debugRelease, '$1signingConfig signingConfigs.production')
    .replace('signingConfigs {', `signingConfigs {
        // StayOn release signing
        production {
            def path = System.getenv("STAYON_KEYSTORE")
            if (path) storeFile file(path)
            storePassword System.getenv("STAYON_STORE_PASSWORD")
            keyAlias System.getenv("STAYON_KEY_ALIAS")
            keyPassword System.getenv("STAYON_KEY_PASSWORD")
        }`);
}

module.exports = (config) => {
  config = withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:allowBackup'] = 'false';
    app.$['android:fullBackupContent'] = 'false';
    app.$['android:dataExtractionRules'] = '@xml/stayon_extraction_rules';
    return mod;
  });
  return withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = configureSigning(mod.modResults.contents);
    return mod;
  });
};
module.exports.configureSigning = configureSigning;
