// js/app.js
// PintMate MVP v2 - Supabase version
//
// IMPORTANT:
// Most functions now talk to Supabase, so they are async.
// Use: await PM.load(), await PM.createVoucher(...), await PM.redeemVoucher(...)

const PM = (() => {
  const DEFAULT_PUB_SLUG = "demo-arms";

  let cachedPub = null;
  let cachedProducts = [];

  function requireSupabase() {
    if (typeof sb === "undefined") {
      throw new Error(
        "Supabase client not found. Check that the Supabase CDN and js/supabaseClient.js are loaded before js/app.js."
      );
    }
  }

  function getPubSlug() {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get("pub") ||
      document.body?.dataset?.pubSlug ||
      DEFAULT_PUB_SLUG
    ).trim().toLowerCase();
  }

  function money(value) {
    const n = Number(value || 0);
    if (n >= 100 && Number.isInteger(n)) return "£" + (n / 100).toFixed(2);
    return "£" + n.toFixed(2);
  }

  function toPence(value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) {
      throw new Error("Price must be a positive number");
    }
    if (Number.isInteger(n) && n >= 100) return n;
    return Math.round(n * 100);
  }

  function normaliseProduct(product) {
    return {
      id: product.id,
      pub_id: product.pub_id,
      name: product.name,
      description: product.description || "",
      price_pence: product.price_pence,
      price: Number(product.price_pence || 0) / 100,
      available: !!product.active,
      active: !!product.active,
      sort_order: product.sort_order || 0
    };
  }

  function normaliseVoucher(row, fallback = {}) {
    return {
      id: row.voucher_id || row.id,
      code: row.voucher_code || row.code,
      pub_id: row.pub_id || fallback.pub_id || cachedPub?.id,
      product_id: row.product_id || fallback.product_id,
      product_name: row.product_name || fallback.product_name || "",
      price_pence: row.price_pence ?? fallback.price_pence,
      price: Number(row.price_pence ?? fallback.price_pence ?? 0) / 100,
      buyer_name: row.buyer_name || fallback.buyer_name || "Someone",
      recipient_name: row.recipient_name || fallback.recipient_name || "Friend",
      message: row.message || fallback.message || "",
      status: row.status || fallback.status || "unused",
      expires_at: row.expires_at || fallback.expires_at || null,
      created_at: row.created_at || fallback.created_at || null,
      redeemed_at: row.redeemed_at || fallback.redeemed_at || null,
      redeemed_by: row.redeemed_by || fallback.redeemed_by || null
    };
  }

  async function load(pubSlug = getPubSlug()) {
    requireSupabase();

    const { data: pub, error: pubError } = await sb
      .from("pubs")
      .select("id, name, slug, address, active")
      .eq("slug", pubSlug)
      .eq("active", true)
      .single();

    if (pubError) {
      console.error("Could not load pub:", pubError);
      throw new Error("Could not load pub. Check the pub slug and Supabase RLS policies.");
    }

    const { data: products, error: productsError } = await sb
      .from("products")
      .select("id, pub_id, name, description, price_pence, active, sort_order")
      .eq("pub_id", pub.id)
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (productsError) {
      console.error("Could not load products:", productsError);
      throw new Error("Could not load products. Check the products table and RLS policies.");
    }

    cachedPub = pub;
    cachedProducts = (products || []).map(normaliseProduct);

    return {
      pubs: [
        {
          id: pub.id,
          name: pub.name,
          slug: pub.slug,
          town: pub.address || "",
          address: pub.address || "",
          active: pub.active
        }
      ],
      products: cachedProducts,
      vouchers: []
    };
  }

  async function createVoucher({
    pub_id,
    product_id,
    buyer_name,
    recipient_name,
    message
  }) {
    requireSupabase();

    const pubSlug = getPubSlug();

    const { data, error } = await sb.rpc("create_demo_voucher", {
      p_pub_slug: pubSlug,
      p_product_id: product_id,
      p_buyer_name: buyer_name || null,
      p_recipient_name: recipient_name || null,
      p_message: message || null
    });

    if (error) {
      console.error("Could not create voucher:", error);
      throw new Error(error.message || "Could not create voucher.");
    }

    const row = Array.isArray(data) ? data[0] : data;

    if (!row) {
      throw new Error("No voucher returned from Supabase.");
    }

    return normaliseVoucher(row, {
      pub_id,
      product_id,
      buyer_name,
      recipient_name,
      message,
      status: "unused"
    });
  }

  async function redeemVoucher(inputCode, staffName = "Bar Staff") {
    requireSupabase();

    const code = String(inputCode || "").trim().toUpperCase();

    if (!code) {
      return { ok: false, reason: "empty_code" };
    }

    const { data, error } = await sb.rpc("redeem_voucher", {
      p_code: code,
      p_device_label: staffName || "Bar Staff"
    });

    if (error) {
      console.error("Could not redeem voucher:", error);
      return {
        ok: false,
        reason: "supabase_error",
        message: error.message
      };
    }

    const result = Array.isArray(data) ? data[0] : data;

    if (!result) {
      return {
        ok: false,
        reason: "no_result",
        message: "No result returned from Supabase."
      };
    }

    const voucher = normaliseVoucher(result);

    if (!result.success) {
      let reason = "not_valid";
      const msg = String(result.message || "").toLowerCase();

      if (msg.includes("not found")) reason = "not_found";
      if (msg.includes("already")) reason = "already_redeemed";
      if (msg.includes("expired")) reason = "expired";
      if (msg.includes("not logged")) reason = "not_logged_in";
      if (msg.includes("another pub")) reason = "wrong_pub";

      return {
        ok: false,
        reason,
        message: result.message,
        voucher
      };
    }

    return {
      ok: true,
      message: result.message,
      voucher
    };
  }

  async function updateProduct(productId, updates) {
    requireSupabase();

    const payload = {};

    if (Object.prototype.hasOwnProperty.call(updates, "name")) {
      payload.name = updates.name;
    }

    if (Object.prototype.hasOwnProperty.call(updates, "description")) {
      payload.description = updates.description;
    }

    if (Object.prototype.hasOwnProperty.call(updates, "price")) {
      payload.price_pence = toPence(updates.price);
    }

    if (Object.prototype.hasOwnProperty.call(updates, "price_pence")) {
      payload.price_pence = toPence(updates.price_pence);
    }

    if (Object.prototype.hasOwnProperty.call(updates, "available")) {
      payload.active = !!updates.available;
    }

    if (Object.prototype.hasOwnProperty.call(updates, "active")) {
      payload.active = !!updates.active;
    }

    if (Object.prototype.hasOwnProperty.call(updates, "sort_order")) {
      payload.sort_order = Number(updates.sort_order) || 0;
    }

    const { data, error } = await sb
      .from("products")
      .update(payload)
      .eq("id", productId)
      .select("id, pub_id, name, description, price_pence, active, sort_order")
      .single();

    if (error) {
      console.error("Could not update product:", error);
      throw new Error(error.message || "Could not update product.");
    }

    return normaliseProduct(data);
  }

  async function addProduct({ pub_id, name, price, description = "" }) {
    requireSupabase();

    if (!cachedPub && !pub_id) {
      await load();
    }

    const payload = {
      pub_id: pub_id || cachedPub.id,
      name: String(name || "").trim(),
      description: description || null,
      price_pence: toPence(price),
      active: true,
      sort_order: cachedProducts.length + 1
    };

    if (!payload.name) {
      throw new Error("Product name is required.");
    }

    const { data, error } = await sb
      .from("products")
      .insert(payload)
      .select("id, pub_id, name, description, price_pence, active, sort_order")
      .single();

    if (error) {
      console.error("Could not add product:", error);
      throw new Error(error.message || "Could not add product.");
    }

    return normaliseProduct(data);
  }

  async function listVouchersForStaff() {
    requireSupabase();

    const { data, error } = await sb
      .from("vouchers")
      .select(`
        id,
        pub_id,
        product_id,
        code,
        buyer_name,
        recipient_name,
        message,
        status,
        expires_at,
        redeemed_at,
        created_at,
        products (
          name,
          price_pence
        )
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load vouchers:", error);
      throw new Error(error.message || "Could not load vouchers.");
    }

    return (data || []).map(v => normaliseVoucher({
      ...v,
      product_name: v.products?.name,
      price_pence: v.products?.price_pence
    }));
  }

  async function staffLogin(email, password) {
    requireSupabase();

    const { data, error } = await sb.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      console.error("Login failed:", error);
      throw new Error(error.message || "Login failed.");
    }

    return data;
  }

  async function staffLogout() {
    requireSupabase();

    const { error } = await sb.auth.signOut();

    if (error) {
      console.error("Logout failed:", error);
      throw new Error(error.message || "Logout failed.");
    }

    return true;
  }

  async function getSession() {
    requireSupabase();

    const { data, error } = await sb.auth.getSession();

    if (error) {
      console.error("Could not get session:", error);
      throw new Error(error.message || "Could not get session.");
    }

    return data.session;
  }

  function save() {
    console.warn("PM.save() is disabled in the Supabase version. Data is saved directly to Supabase.");
  }

  function resetDemo() {
    alert("Reset demo is disabled in the Supabase version. Edit/reset data in Supabase instead.");
    location.reload();
  }

  return {
    load,
    save,
    money,
    createVoucher,
    redeemVoucher,
    updateProduct,
    addProduct,
    resetDemo,
    staffLogin,
    staffLogout,
    getSession,
    listVouchersForStaff,
    getPubSlug
  };
})();
