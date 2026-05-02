import { useEffect, useRef, useState } from "react";
import { Platform, StatusBar, StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

// URL de l'intranet déployé sur Vercel — mettre à jour après déploiement
const INTRANET_URL = "https://your-app.vercel.app";

async function setupNotificationChannels() {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync("crf-critical", {
    name: "Alertes critiques",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 300, 200, 300],
    lightColor: "#E2001A",
    bypassDnd: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    sound: "default",
  });

  await Notifications.setNotificationChannelAsync("crf-default", {
    name: "Alertes",
    importance: Notifications.AndroidImportance.HIGH,
    sound: "default",
  });
}

async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) return null;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") return null;

  await setupNotificationChannels();

  const token = await Notifications.getExpoPushTokenAsync({
    projectId: Constants.expoConfig?.extra?.eas?.projectId,
  });

  return token.data;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function App() {
  const webviewRef = useRef<WebView>(null);
  const [pushToken, setPushToken] = useState<string | null>(null);

  useEffect(() => {
    registerForPushNotifications().then(setPushToken);

    const sub = Notifications.addNotificationResponseReceivedListener(() => {
      webviewRef.current?.reload();
    });
    return () => sub.remove();
  }, []);

  // Injecte le token dans la WebView — le site l'envoie au backend après login
  const injectedJS = pushToken
    ? `window.__expoPushToken = ${JSON.stringify(pushToken)}; true;`
    : `true;`;

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      JSON.parse(event.nativeEvent.data);
    } catch {}
  };

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#E2001A" barStyle="light-content" />
      <WebView
        ref={webviewRef}
        source={{ uri: INTRANET_URL }}
        style={styles.webview}
        injectedJavaScript={injectedJS}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#E2001A" },
  webview: { flex: 1 },
});
