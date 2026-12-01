export const environment = {
  production: false,
  apiUrl: 'http://localhost:8000',
  // URL del proyecto CajaQR (qr_data) en desarrollo. Aquí su `ng serve` corre
  // en la IP de LAN (para abrirlo desde el celular) mientras hospital3 usa
  // localhost:4200. Ajusta host/puerto según cómo levantes qr_data.
  qrDataUrl: 'http://192.88.1.117:4200'
  // apiUrl: 'https://www.htecpan.com/fah'
};
