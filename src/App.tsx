import { useState } from 'react';
import PaymentScreen from './screens/PaymentScreen';
import HistoryScreen from './screens/HistoryScreen';
import AdminScreen from './screens/AdminScreen';
import './App.css';

type Screen = 'PAYMENT' | 'HISTORY' | 'ADMIN';

function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('PAYMENT');

  const navigateTo = (screen: Screen) => setCurrentScreen(screen);

  return (
    <>
      {currentScreen === 'PAYMENT' && (
        <PaymentScreen
          onNavigateHistory={() => navigateTo('HISTORY')}
          onNavigateAdmin={() => navigateTo('ADMIN')}
        />
      )}
      {currentScreen === 'HISTORY' && (
        <HistoryScreen onBack={() => navigateTo('PAYMENT')} />
      )}
      {currentScreen === 'ADMIN' && (
        <AdminScreen onBack={() => navigateTo('PAYMENT')} />
      )}
    </>
  )
}

export default App;
