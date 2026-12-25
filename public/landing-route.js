// Old bookmarks and existing Supabase redirects still arrive at the home URL.
function openPlatformRoute() {
  const query = new URLSearchParams(location.search);
  const hash = location.hash.slice(1);
  const fragment = new URLSearchParams(hash);
  const platformPath = /^(auth|adult|child|attempt|result)\//.test(hash);
  if (platformPath || query.has('auth_callback') || query.has('code') || query.has('error') || query.has('error_code') || fragment.has('access_token') || fragment.has('error') || fragment.has('error_code')) {
    const target = new URL('platform.html', location.href);
    target.search = location.search;
    target.hash = location.hash;
    location.replace(target.href);
  }
}
openPlatformRoute();
window.addEventListener('hashchange', openPlatformRoute);
