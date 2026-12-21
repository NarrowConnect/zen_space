import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';
import { WebView } from 'react-native-webview';

SplashScreen.preventAutoHideAsync().catch(() => {});

const ZEN_URL = (Constants.expoConfig?.extra?.zenUrl || 'https://zen.narrowconnect.com.br').replace(/\/$/, '');
const ZEN_HOST = new URL(ZEN_URL).host.replace(/^www\./, '');
const APP_CALLBACK = 'zenspace://auth';
const BACKGROUND = '#03080b';

// Avisa a página que ela roda dentro do app (esconde "Instalar" e usa o login nativo do Google)
const INJECTED_BEFORE_LOAD = `
  window.__ZEN_NATIVE__ = { platform: 'ios', version: ${JSON.stringify(Constants.expoConfig?.version || '1.0.0')} };
  true;
`;

// Domínios que abrem dentro do app; qualquer outro link vai para o Safari.
function opensInsideApp(url) {
  if (/^(about:|blob:|data:)/.test(url)) return true;
  try {
    const host = new URL(url).host;
    return host === ZEN_HOST || host.endsWith(`.${ZEN_HOST}`) || host === 'spotify.com' || host.endsWith('.spotify.com');
  } catch {
    return false;
  }
}

function getParam(url, name) {
  const match = new RegExp(`[?&]${name}=([^&#]*)`).exec(url);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  const webView = useRef(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const go = useCallback((path) => {
    webView.current?.injectJavaScript(`window.location.href = ${JSON.stringify(ZEN_URL + path)}; true;`);
  }, []);

  const googleLogin = useCallback(async () => {
    const result = await WebBrowser.openAuthSessionAsync(`${ZEN_URL}/api/auth/app/start`, APP_CALLBACK);
    if (result.type !== 'success') return; // usuário fechou a janela
    const code = getParam(result.url, 'code');
    if (code) go(`/api/auth/app/finish?code=${encodeURIComponent(code)}`);
    else if (getParam(result.url, 'error') === '1') go('/?login=erro');
  }, [go]);

  const onMessage = useCallback((event) => {
    let data;
    try { data = JSON.parse(event.nativeEvent.data); } catch { return; }
    if (data?.type === 'google-login') googleLogin();
  }, [googleLogin]);

  const onShouldStartLoadWithRequest = useCallback((request) => {
    if (!request.isTopFrame || opensInsideApp(request.url)) return true;
    Linking.openURL(request.url).catch(() => {});
    return false;
  }, []);

  const retry = useCallback(() => {
    setFailed(false);
    setLoading(true);
    webView.current?.reload();
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <StatusBar style="light" />
        <WebView
          ref={webView}
          source={{ uri: ZEN_URL }}
          style={styles.webview}
          originWhitelist={['*']}
          injectedJavaScriptBeforeContentLoaded={INJECTED_BEFORE_LOAD}
          applicationNameForUserAgent="ZenSpaceApp/1.0"
          onMessage={onMessage}
          onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
          sharedCookiesEnabled
          domStorageEnabled
          javaScriptEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          allowsBackForwardNavigationGestures
          allowsLinkPreview={false}
          pullToRefreshEnabled
          decelerationRate="normal"
          contentInsetAdjustmentBehavior="never"
          onLoadEnd={() => {
            setLoading(false);
            SplashScreen.hideAsync().catch(() => {});
          }}
          onError={() => setFailed(true)}
          onHttpError={(event) => {
            if (event.nativeEvent.statusCode >= 500 && event.nativeEvent.url.replace(/\/$/, '') === ZEN_URL) setFailed(true);
          }}
          // O iOS pode encerrar a WebView em segundo plano; recarrega para não ficar tela branca
          onContentProcessDidTerminate={() => webView.current?.reload()}
        />
        {loading && !failed && (
          <View style={styles.overlay} pointerEvents="none">
            <ActivityIndicator color="#5eead4" />
          </View>
        )}
        {failed && (
          <View style={styles.overlay}>
            <Text style={styles.title}>Sem conexão</Text>
            <Text style={styles.text}>Não foi possível abrir o ZenSpace. Verifique sua internet e tente de novo.</Text>
            <Pressable style={styles.button} onPress={retry}>
              <Text style={styles.buttonText}>Tentar de novo</Text>
            </Pressable>
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BACKGROUND },
  webview: { flex: 1, backgroundColor: BACKGROUND },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 32,
    backgroundColor: BACKGROUND,
  },
  title: { color: '#e2f3f1', fontSize: 20, fontWeight: '600' },
  text: { color: '#9fb8b4', fontSize: 15, textAlign: 'center', maxWidth: 300 },
  button: { marginTop: 8, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 999, backgroundColor: '#10b981' },
  buttonText: { color: '#03080b', fontWeight: '600', fontSize: 15 },
});
