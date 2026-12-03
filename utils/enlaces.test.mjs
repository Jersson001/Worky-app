import { leerRed, limpiarRedes, redesParaMostrar, esHttps, analizarVideo, plataformaDe } from './enlaces.ts';
let f = 0; const ok = (n, c, d = '') => { console.log(`${c ? '  OK  ' : ' FALLA'}  ${n}${d ? ' — ' + d : ''}`); if (!c) f++; };
const url = (red, e) => { const r = leerRed(red, e); return r.ok ? r.url : 'ERR:' + r.motivo; };

// ── Redes: el usuario escribe como puede
ok('vacío es válido y no muestra nada', url('instagram', '') === '' && url('instagram', '   ') === '');
ok('@usuario', url('instagram', '@mitienda') === 'https://www.instagram.com/mitienda');
ok('usuario a secas', url('instagram', 'mi.tienda_01') === 'https://www.instagram.com/mi.tienda_01');
ok('instagram.com/usuario sin https', url('instagram', 'instagram.com/mitienda') === 'https://instagram.com/mitienda');
ok('con www y https', url('instagram', 'https://www.instagram.com/mitienda/') === 'https://www.instagram.com/mitienda');
ok('quita ?igsh= y rastreadores', url('instagram', 'https://www.instagram.com/mitienda/?igsh=MWx3&utm_source=qr') === 'https://www.instagram.com/mitienda');
ok('http se sube a https', url('facebook', 'http://facebook.com/mitienda') === 'https://facebook.com/mitienda');
ok('facebook por usuario', url('facebook', 'mitienda') === 'https://www.facebook.com/mitienda');
ok('facebook profile.php conserva el id', url('facebook', 'https://www.facebook.com/profile.php?id=1000123&sk=about') === 'https://www.facebook.com/profile.php?id=1000123');
ok('tiktok @usuario', url('tiktok', '@mitienda') === 'https://www.tiktok.com/@mitienda');
ok('tiktok pegado', url('tiktok', 'https://www.tiktok.com/@mitienda?lang=es') === 'https://www.tiktok.com/@mitienda');
ok('youtube @canal', url('youtube', '@mitienda') === 'https://www.youtube.com/@mitienda');
ok('youtube canal por url', url('youtube', 'youtube.com/@mitienda') === 'https://youtube.com/@mitienda');
ok('web sin esquema', url('web', 'www.mitienda.com') === 'https://www.mitienda.com');
ok('web con ruta y barra final', url('web', 'https://mitienda.com/catalogo/') === 'https://mitienda.com/catalogo');
ok('web http se sube a https', url('web', 'http://mitienda.com') === 'https://mitienda.com');
ok('web en mayúsculas', url('web', 'WWW.MiTienda.COM') === 'https://www.mitienda.com');

// ── Redes: lo que NO debe pasar
ok('javascript: se rechaza', url('web', 'javascript:alert(1)').startsWith('ERR:'));
ok('javascript: en el campo de instagram', url('instagram', 'javascript:alert(1)').startsWith('ERR:'));
ok('data: se rechaza', url('web', 'data:text/html,<script>alert(1)</script>').startsWith('ERR:'));
ok('mailto: se rechaza', url('web', 'mailto:a@b.com').startsWith('ERR:'));
ok('ftp: se rechaza', url('web', 'ftp://mitienda.com/x').startsWith('ERR:'));
ok('con usuario:clave@ se rechaza', url('web', 'https://admin:1234@mitienda.com').startsWith('ERR:'));
ok('en el campo de Instagram no cabe otro sitio', url('instagram', 'https://tiendafalsa.com/mitienda').startsWith('ERR:Ese enlace no es de Instagram'));
ok('ni uno que lo contenga como subdominio engañoso', url('instagram', 'https://instagram.com.malo.com/x').startsWith('ERR:'));
ok('ni con instagram.com como ruta', url('instagram', 'https://malo.com/instagram.com/mitienda').startsWith('ERR:'));
ok('tiktok pegado en instagram', url('instagram', 'https://www.tiktok.com/@mitienda').startsWith('ERR:'));
ok('el enlace sin usuario se rechaza', url('instagram', 'https://instagram.com/').startsWith('ERR:'));
ok('localhost no es una web pública', url('web', 'http://localhost:3000').startsWith('ERR:'));
ok('una IP no es una web pública', url('web', 'http://192.168.1.5').startsWith('ERR:'));
ok('«mitienda» sola no es una web', url('web', 'mitienda').startsWith('ERR:'));
ok('un enlace enorme se rechaza', url('web', 'https://a.com/' + 'x'.repeat(300)).startsWith('ERR:'));
ok('con espacios o símbolos raros no es usuario', url('instagram', 'mi tienda!').startsWith('ERR:'));

// ── limpiarRedes / mostrar
const l = limpiarRedes({ instagram: '@mitienda', facebook: '', tiktok: 'https://malo.com/x', web: 'mitienda.com' });
ok('limpiarRedes deja solo las que valen', Object.keys(l).sort().join() === 'instagram,web', JSON.stringify(l));
ok('limpiarRedes con null no rompe', Object.keys(limpiarRedes(null)).length === 0 && Object.keys(limpiarRedes(undefined)).length === 0);
ok('para mostrar solo pasan direcciones https', redesParaMostrar({ instagram: 'https://www.instagram.com/x', web: 'javascript:alert(1)', facebook: 'http://facebook.com/x' }).map(r => r.red.id).join() === 'instagram');
ok('esHttps rechaza lo raro', !esHttps('javascript:alert(1)') && !esHttps('http://a.com') && !esHttps('https://user:p@a.com') && !esHttps('') && esHttps('https://a.com/x'));

// ── Videos
const v = (e) => analizarVideo(e);
ok('youtube watch', v('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s')?.url === 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
ok('youtu.be', v('https://youtu.be/dQw4w9WgXcQ?si=abc')?.url === 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' && v('https://youtu.be/dQw4w9WgXcQ').plataforma === 'youtube');
ok('youtube shorts', v('https://youtube.com/shorts/dQw4w9WgXcQ')?.url === 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
ok('youtube móvil', v('m.youtube.com/watch?v=dQw4w9WgXcQ')?.plataforma === 'youtube');
ok('youtube con id de largo malo', v('https://youtu.be/corto') === null);
ok('instagram reel', v('https://www.instagram.com/reel/C8aBcDeFgHi/?igsh=xyz')?.url === 'https://www.instagram.com/reel/C8aBcDeFgHi/');
ok('instagram reels (plural) se normaliza', v('https://www.instagram.com/reels/C8aBcDeFgHi/')?.url === 'https://www.instagram.com/reel/C8aBcDeFgHi/');
ok('instagram publicación /p/', v('instagram.com/p/C8aBcDeFgHi')?.plataforma === 'instagram');
ok('instagram perfil NO es un video', v('https://www.instagram.com/mitienda/') === null);
ok('tiktok video', v('https://www.tiktok.com/@mitienda/video/7312345678901234567?lang=es')?.url === 'https://www.tiktok.com/@mitienda/video/7312345678901234567');
ok('tiktok corto vm.', v('https://vm.tiktok.com/ZMabc123/')?.plataforma === 'tiktok');
ok('tiktok perfil NO es un video', v('https://www.tiktok.com/@mitienda') === null);
ok('facebook watch', v('https://www.facebook.com/watch/?v=1234567890')?.url === 'https://www.facebook.com/watch/?v=1234567890');
ok('facebook /videos/', v('https://www.facebook.com/mitienda/videos/1234567890/')?.url === 'https://www.facebook.com/mitienda/videos/1234567890');
ok('facebook reel', v('https://www.facebook.com/reel/1234567890')?.plataforma === 'facebook');
ok('fb.watch', v('https://fb.watch/abcDEF123/')?.plataforma === 'facebook');
ok('vimeo', v('https://vimeo.com/123456789')?.url === 'https://vimeo.com/123456789' && v('https://player.vimeo.com/video/123456789')?.plataforma === 'vimeo');
ok('drive', v('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing')?.url === 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view');
ok('drive que no es un archivo se rechaza', v('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv') === null);
ok('un sitio cualquiera no es un video', v('https://sitio-raro.com/video.mp4') === null && v('https://mitienda.com') === null);
ok('un dominio engañoso no pasa', v('https://youtube.com.malo.com/watch?v=dQw4w9WgXcQ') === null && v('https://malo.com/youtube.com/watch?v=dQw4w9WgXcQ') === null);
ok('javascript:/data: no son videos', v('javascript:alert(1)') === null && v('data:text/html,hola') === null);
ok('vacío o enorme', v('') === null && v('https://youtu.be/' + 'a'.repeat(400)) === null);
ok('plataformaDe lee un enlace ya guardado', plataformaDe('https://www.youtube.com/watch?v=dQw4w9WgXcQ') === 'youtube' && plataformaDe('javascript:x') === null && plataformaDe(null) === null);
console.log(f ? `\n${f} fallo(s)` : '\nTodo bien'); process.exit(f ? 1 : 0);
