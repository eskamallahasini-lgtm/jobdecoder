import {createRoot} from 'react-dom/client';
import { installUserStorageShim } from './utils/userStorageShim';
import App from './App.tsx';
import './index.css';

installUserStorageShim();

createRoot(document.getElementById('root')!).render(<App />);
