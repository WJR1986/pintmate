const PM = (() => {
  const KEY = 'pintmate_demo_v1';

  const starterData = {
    pubs: [
      { id: 'red-lion', name: 'The Red Lion', town: 'Alnwick', active: true }
    ],
    products: [
      { id: 'guinness', pub_id: 'red-lion', name: 'Guinness', price: 5.40, available: true },
      { id: 'madri', pub_id: 'red-lion', name: 'Madri', price: 5.20, available: true },
      { id: 'soft-credit', pub_id: 'red-lion', name: '£5 Bar Credit', price: 5.00, available: true }
    ],
    vouchers: []
  };

  function load(){
    const raw = localStorage.getItem(KEY);
    if(!raw){ save(starterData); return structuredClone(starterData); }
    return JSON.parse(raw);
  }

  function save(data){ localStorage.setItem(KEY, JSON.stringify(data)); }

  function money(n){ return '£' + Number(n).toFixed(2); }

  function code(){
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const part = () => Array.from({length:4}, () => chars[Math.floor(Math.random()*chars.length)]).join('');
    return `PINT-${part()}-${part()}`;
  }

  function createVoucher({ pub_id, product_id, buyer_name, recipient_name, message }){
    const data = load();
    const product = data.products.find(p => p.id === product_id && p.pub_id === pub_id);
    if(!product) throw new Error('Product not found');
    const voucher = {
      id: crypto.randomUUID(),
      code: code(),
      pub_id,
      product_id,
      product_name: product.name,
      price: product.price,
      buyer_name: buyer_name || 'Someone',
      recipient_name: recipient_name || 'Friend',
      message: message || '',
      status: 'unused',
      created_at: new Date().toISOString(),
      redeemed_at: null,
      redeemed_by: null
    };
    data.vouchers.unshift(voucher);
    save(data);
    return voucher;
  }

  function redeemVoucher(inputCode, staffName='Bar Staff'){
    const data = load();
    const normalised = inputCode.trim().toUpperCase();
    const voucher = data.vouchers.find(v => v.code.toUpperCase() === normalised);
    if(!voucher) return { ok:false, reason:'not_found' };
    if(voucher.status === 'redeemed') return { ok:false, reason:'already_redeemed', voucher };
    voucher.status = 'redeemed';
    voucher.redeemed_at = new Date().toISOString();
    voucher.redeemed_by = staffName || 'Bar Staff';
    save(data);
    return { ok:true, voucher };
  }

  function updateProduct(productId, updates){
    const data = load();
    const product = data.products.find(p => p.id === productId);
    if(!product) throw new Error('Product not found');
    Object.assign(product, updates);
    save(data);
    return product;
  }

  function addProduct({pub_id='red-lion', name, price}){
    const data = load();
    const product = {
      id: name.toLowerCase().replace(/[^a-z0-9]+/g,'-') + '-' + Date.now().toString(36),
      pub_id,
      name,
      price:Number(price),
      available:true
    };
    data.products.push(product);
    save(data);
    return product;
  }

  function resetDemo(){ save(starterData); location.reload(); }

  return { load, save, money, createVoucher, redeemVoucher, updateProduct, addProduct, resetDemo };
})();
