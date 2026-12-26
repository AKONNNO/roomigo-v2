// usePageTitle hook — developed by Prince Korankye Akonno
import { useEffect } from 'react';

// Sets the browser tab title (and optionally the meta description) per page.
const usePageTitle = (title, description) => {
  useEffect(() => {
    if (title) document.title = title;

    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', description);
    }
  }, [title, description]);
};

export default usePageTitle;
