import * as SplashScreen from 'expo-splash-screen';
import { AppNavigator } from '@/navigation/AppNavigator';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return <AppNavigator />;
}
