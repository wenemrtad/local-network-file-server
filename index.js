
const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Thư mục bạn muốn chia sẻ - THAY ĐỔI ĐƯỜNG DẪN NÀY
const SHARED_FOLDER = 'C:\\Users\\wenemrtad\\Pictures'; // Windows
// const SHARED_FOLDER = '/home/username/Documents'; // Linux/Mac

// Middleware để parse request body
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CSS cho giao diện đẹp hơn
const CSS_STYLE = `
<style>
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px;
    background: #f5f5f5;
  }
  h1 {
    color: #333;
    border-bottom: 2px solid #007bff;
    padding-bottom: 10px;
  }
  .path {
    background: #fff;
    padding: 10px;
    border-radius: 5px;
    margin: 15px 0;
    border-left: 4px solid #007bff;
  }
  .file-list {
    background: #fff;
    border-radius: 8px;
    padding: 20px;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  }
  .file-item {
    padding: 12px;
    margin: 5px 0;
    border-radius: 5px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    transition: background 0.2s;
  }
  .file-item:hover {
    background: #f8f9fa;
  }
  .folder {
    color: #007bff;
    cursor: pointer;
    font-weight: 500;
  }
  .file {
    color: #333;
  }
  .icon {
    margin-right: 10px;
    font-size: 20px;
  }
  .download-btn {
    background: #28a745;
    color: white;
    border: none;
    padding: 8px 15px;
    border-radius: 5px;
    cursor: pointer;
    text-decoration: none;
    font-size: 14px;
  }
  .download-btn:hover {
    background: #218838;
  }
  .back-btn {
    display: inline-block;
    margin: 10px 0;
    color: #007bff;
    text-decoration: none;
    font-weight: 500;
  }
  .back-btn:hover {
    text-decoration: underline;
  }
  .info {
    color: #666;
    font-size: 14px;
  }
</style>
`;

// Trang chủ - hiển thị danh sách file
app.get('/', (req, res) => {
  const subPath = req.query.path || '';
  const fullPath = path.join(SHARED_FOLDER, subPath);

  // Kiểm tra bảo mật - không cho truy cập ra ngoài thư mục chia sẻ
  if (!fullPath.startsWith(SHARED_FOLDER)) {
    return res.status(403).send('Truy cập bị từ chối!');
  }

  // Kiểm tra thư mục có tồn tại không
  if (!fs.existsSync(fullPath)) {
    return res.status(404).send('Thư mục không tồn tại!');
  }

  fs.readdir(fullPath, { withFileTypes: true }, (err, files) => {
    if (err) {
      return res.status(500).send('Lỗi đọc thư mục: ' + err.message);
    }

    let html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>File Server</title>
        ${CSS_STYLE}
      </head>
      <body>
        <h1>📁 File Server</h1>
        <div class="path">
          <strong>Thư mục hiện tại:</strong> ${subPath || '/ (Gốc)'}
        </div>
    `;

    // Nút quay lại
    if (subPath) {
      const parentPath = path.dirname(subPath);
      const backPath = parentPath === '.' ? '' : parentPath;
      html += `<a href="/?path=${encodeURIComponent(backPath)}" class="back-btn">⬅️ Quay lại</a>`;
    }

    html += '<div class="file-list">';

    // Sắp xếp: thư mục trước, file sau
    files.sort((a, b) => {
      if (a.isDirectory() && !b.isDirectory()) return -1;
      if (!a.isDirectory() && b.isDirectory()) return 1;
      return a.name.localeCompare(b.name);
    });

    files.forEach(file => {
      const filePath = path.join(subPath, file.name);
      const stats = fs.statSync(path.join(fullPath, file.name));
      const size = file.isFile() ? formatBytes(stats.size) : '';

      if (file.isDirectory()) {
        html += `
          <div class="file-item">
            <div>
              <span class="icon">📁</span>
              <a href="/?path=${encodeURIComponent(filePath)}" class="folder">${file.name}</a>
            </div>
            <span class="info">Thư mục</span>
          </div>
        `;
      } else {
        html += `
          <div class="file-item">
            <div>
              <span class="icon">📄</span>
              <span class="file">${file.name}</span>
              <span class="info" style="margin-left: 15px;">(${size})</span>
            </div>
            <a href="/download?path=${encodeURIComponent(filePath)}" class="download-btn">⬇️ Tải về</a>
          </div>
        `;
      }
    });

    html += '</div></body></html>';
    res.send(html);
  });
});

// Route tải file
app.get('/download', (req, res) => {
  const filePath = req.query.path;
  const fullPath = path.join(SHARED_FOLDER, filePath);

  // Kiểm tra bảo mật
  if (!fullPath.startsWith(SHARED_FOLDER)) {
    return res.status(403).send('Truy cập bị từ chối!');
  }

  // Kiểm tra file có tồn tại không
  if (!fs.existsSync(fullPath)) {
    return res.status(404).send('File không tồn tại!');
  }

  // Kiểm tra có phải là file không
  if (!fs.statSync(fullPath).isFile()) {
    return res.status(400).send('Không thể tải thư mục!');
  }

  // Tải file
  res.download(fullPath, path.basename(fullPath), (err) => {
    if (err) {
      console.error('Lỗi khi tải file:', err);
      if (!res.headersSent) {
        res.status(500).send('Lỗi khi tải file!');
      }
    }
  });
});

// Hàm format kích thước file
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Lấy địa chỉ IP của máy
function getLocalIP() {
  const { networkInterfaces } = require('os');
  const nets = networkInterfaces();
  
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

// Khởi động server
app.listen(PORT, () => {
  const localIP = getLocalIP();
  console.log('\n=================================');
  console.log('🚀 File Server đã khởi động!');
  console.log('=================================');
  console.log(`📂 Thư mục chia sẻ: ${SHARED_FOLDER}`);
  console.log(`\n🌐 Truy cập từ máy này:`);
  console.log(`   http://localhost:${PORT}`);
  console.log(`\n📱 Truy cập từ điện thoại/thiết bị khác:`);
  console.log(`   http://${localIP}:${PORT}`);
  console.log('=================================\n');
});