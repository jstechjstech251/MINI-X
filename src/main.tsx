import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx';
import './index.css';

const rootElement = document.getElementById('root');

if (rootElement) {
  try {
    createRoot(rootElement).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to start MINI X.';
    rootElement.textContent = '';

    const wrap = document.createElement('div');
    wrap.style.cssText =
      'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#070312;color:#F8F6FC;font-family:system-ui,sans-serif;text-align:center;';

    const card = document.createElement('div');
    card.style.cssText =
      'max-width:340px;width:100%;padding:24px;border-radius:24px;background:#120826;border:1px solid rgba(245,183,39,0.5);';

    const title = document.createElement('h1');
    title.textContent = 'MINI X failed to start';
    title.style.cssText = 'font-size:20px;font-weight:700;margin:0 0 8px;';

    const detail = document.createElement('p');
    detail.textContent = message;
    detail.style.cssText =
      'font-size:12px;color:#FCA5A5;word-break:break-word;margin:0 0 18px;';

    const btn = document.createElement('button');
    btn.textContent = 'Reload App';
    btn.style.cssText =
      'width:100%;height:46px;border-radius:14px;border:none;font-weight:700;background:#F5B727;color:#110820;cursor:pointer;';
    btn.onclick = () => window.location.reload();

    card.appendChild(title);
    card.appendChild(detail);
    card.appendChild(btn);
    wrap.appendChild(card);
    rootElement.appendChild(wrap);
  }
}
