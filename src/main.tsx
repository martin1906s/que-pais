import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { restoreSaveBackup } from './game/saveBackup';

// Antes de montar, recupera la partida del respaldo nativo si el WebView la perdió.
void restoreSaveBackup().finally(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
