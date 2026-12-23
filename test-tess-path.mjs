import('tesseract.js/dist/tesseract.esm.min.js').then(m => console.log('ok')).catch(e => { console.error('ERR', e.message); process.exit(1); })
