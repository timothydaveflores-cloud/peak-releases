const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function afterSign(context) {
  if (context.electronPlatformName !== 'win32') return;

  const appOutDir = context.appOutDir;
  const exePath = path.join(appOutDir, (context.packager.appInfo.productFilename || 'Peak') + '.exe');

  console.log('[afterSign] VMP signing:', exePath);

  try {
    execFileSync('python', ['-m', 'castlabs_evs.vmp', 'sign-pkg', appOutDir], {
      stdio: 'inherit'
    });
    console.log('[afterSign] VMP signing done');
  } catch (err) {
    console.error('[afterSign] VMP signing FAILED:', err && err.message ? err.message : err);
    throw err;
  }
};
