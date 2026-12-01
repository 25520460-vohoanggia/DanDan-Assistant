const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod, withMainApplication } = require('@expo/config-plugins');

/**
 * Expo Config Plugin to inject the Android Home Screen Widget
 * (ScheduleWidgetProvider + WidgetBridgePackage + XML resources)
 * and ensure Kotlin 1.9.25 for Compose compiler compatibility
 * during `expo prebuild --platform android` or EAS APK Build.
 */
function withAndroidScheduleWidget(config) {
  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    app.$ = app.$ || {};
    app.$['android:usesCleartextTraffic'] = 'true';
    app.receiver = app.receiver || [];
    const receiverName = '.widget.ScheduleWidgetProvider';
    const exists = app.receiver.some((r) => r.$['android:name'] === receiverName);

    if (!exists) {
      app.receiver.push({
        $: {
          'android:name': receiverName,
          'android:exported': 'true'
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
              { $: { 'android:name': 'com.lifeos.assistant.WIDGET_REFRESH' } }
            ]
          }
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/widget_schedule_info'
            }
          }
        ]
      });
    }
    return cfg;
  });

  config = withMainApplication(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes('WidgetBridgePackage')) {
      src = src.replace(
        'import com.facebook.react.PackageList',
        'import com.facebook.react.PackageList\nimport com.lifeos.assistant.widget.WidgetBridgePackage'
      );
      src = src.replace(
        'PackageList(this).packages',
        'PackageList(this).packages.apply { add(WidgetBridgePackage()) }'
      );
      cfg.modResults.contents = src;
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const androidRoot = cfg.modRequest.platformProjectRoot;
      const widgetSrcDir = path.join(cfg.modRequest.projectRoot, 'android-widget');
      const javaTargetDir = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'lifeos', 'assistant', 'widget');
      const layoutDir = path.join(androidRoot, 'app', 'src', 'main', 'res', 'layout');
      const xmlDir = path.join(androidRoot, 'app', 'src', 'main', 'res', 'xml');

      fs.mkdirSync(javaTargetDir, { recursive: true });
      fs.mkdirSync(layoutDir, { recursive: true });
      fs.mkdirSync(xmlDir, { recursive: true });

      fs.copyFileSync(path.join(widgetSrcDir, 'ScheduleWidgetProvider.kt'), path.join(javaTargetDir, 'ScheduleWidgetProvider.kt'));
      fs.copyFileSync(path.join(widgetSrcDir, 'WidgetBridgeModule.kt'), path.join(javaTargetDir, 'WidgetBridgeModule.kt'));
      fs.copyFileSync(path.join(widgetSrcDir, 'widget_schedule_layout.xml'), path.join(layoutDir, 'widget_schedule_layout.xml'));
      fs.copyFileSync(path.join(widgetSrcDir, 'widget_schedule_info.xml'), path.join(xmlDir, 'widget_schedule_info.xml'));

      // Tự động đảm bảo Kotlin 1.9.25 tương thích Compose Compiler 1.5.15
      const buildGradlePath = path.join(androidRoot, 'build.gradle');
      if (fs.existsSync(buildGradlePath)) {
        let bg = fs.readFileSync(buildGradlePath, 'utf8');
        bg = bg.replace(/kotlinVersion\s*=\s*findProperty\(['"]android\.kotlinVersion['"]\)\s*\?:?\s*['"][^'"]+['"]/g, "kotlinVersion = findProperty('android.kotlinVersion') ?: '1.9.25'");
        bg = bg.replace(/kotlinVersion\s*=\s*['"][^'"]+['"]/g, "kotlinVersion = '1.9.25'");
        fs.writeFileSync(buildGradlePath, bg, 'utf8');
      }

      const gradlePropertiesPath = path.join(androidRoot, 'gradle.properties');
      if (fs.existsSync(gradlePropertiesPath)) {
        let gp = fs.readFileSync(gradlePropertiesPath, 'utf8');
        if (!gp.includes('android.kotlinVersion')) {
          gp += '\nandroid.kotlinVersion=1.9.25\n';
          fs.writeFileSync(gradlePropertiesPath, gp, 'utf8');
        }
      }

      return cfg;
    }
  ]);

  return config;
}

module.exports = withAndroidScheduleWidget;
