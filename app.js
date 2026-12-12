// @ts-nocheck
"use strict";

// ===============================
// GAPINO - Complete Frontend
// Cloudflare Workers + D1 + Cloudinary
// ===============================

const BASE_PRICE = 350000;
const CART_KEY = "gapino_cart_v3";

const API_URL =
  "https://purple-frost-6725.amirhosseingamer46.workers.dev/api";

const $ = id => document.getElementById(id);

const upload = $("upload");
const image = $("designImage");
const placeholder = $("placeholder");
const shirtShape = $("shirtShape");
const color = $("color");
const size = $("size");
const quantity = $("quantity");
const scale = $("scale");

let imageUrl = null;
let x = 0;
let y = 0;
let dragging = false;
let startX = 0;
let startY = 0;

let cart = [];
let adminToken = null;
let cloudOrders = [];

const statuses = [
  "در انتظار بررسی",
  "در حال آماده‌سازی",
  "ارسال‌شده",
  "تکمیل‌شده",
  "لغوشده"
];

// ===============================
// HELPERS
// ===============================

function money(value) {
  return Number(value).toLocaleString("fa-IR") + " تومان";
}

function makeId() {
  return "GP-" + Date.now().toString(36).toUpperCase();
}

function safeRead(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    alert("فضای ذخیره‌سازی مرورگر کافی نیست.");
    return false;
  }
}

function showMessage(message) {
  const box = $("designMessage");
  if (box) box.textContent = message;
}

// ===============================
// CART
// ===============================

function readCart() {
  return safeRead(CART_KEY).filter(item =>
    typeof item.id === "string" &&
    typeof item.price === "number" &&
    typeof item.quantity === "number" &&
    item.quantity >= 1 &&
    item.quantity <= 20 &&
    typeof item.colorName === "string" &&
    typeof item.size === "string"
  );
}

function saveCart() {
  return saveData(CART_KEY, cart);
}

function updatePrice() {
  let count = Math.floor(Number(quantity.value) || 1);
  count = Math.max(1, Math.min(20, count));

  quantity.value = count;

  $("price").textContent = money(BASE_PRICE);
}

function updateImage() {
  const factor = Number(scale.value) / 100;

  image.style.width = 100 * factor + "px";
  image.style.height = 100 * factor + "px";
  image.style.transform = `translate(${x}px, ${y}px)`;
}

function renderCart() {
  const container = $("cartItems");

  container.replaceChildren();

  if (cart.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "سبد خرید خالی است.";

    container.appendChild(empty);
  }

  cart.forEach(item => {
    const row = document.createElement("div");
    row.className = "cart-item";

    const top = document.createElement("div");
    top.className = "cart-item-top";

    const info = document.createElement("div");

    const title = document.createElement("strong");
    title.textContent = item.name;

    const details = document.createElement("small");
    details.textContent =
      `رنگ: ${item.colorName} | سایز: ${item.size}`;

    const cost = document.createElement("div");
    cost.textContent = money(item.price * item.quantity);

    info.append(
      title,
      document.createElement("br"),
      details,
      document.createElement("br"),
      cost
    );

    const actions = document.createElement("div");
    actions.className = "cart-actions";

    const count = document.createElement("input");

    count.type = "number";
    count.min = "1";
    count.max = "20";
    count.value = item.quantity;
    count.setAttribute("aria-label", "تعداد");

    count.addEventListener("change", () => {
      item.quantity = Math.max(
        1,
        Math.min(20, Math.floor(Number(count.value) || 1))
      );

      saveCart();
      renderCart();
    });

    const remove = document.createElement("button");

    remove.className = "remove";
    remove.textContent = "حذف";

    remove.addEventListener("click", () => {
      cart = cart.filter(p => p.id !== item.id);

      saveCart();
      renderCart();
    });

    actions.append(count, remove);

    top.append(info, actions);

    row.appendChild(top);
    container.appendChild(row);
  });

  const total = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  $("cartTotal").textContent = money(total);
}

// ===============================
// IMAGE UPLOAD
// ===============================

upload.addEventListener("change", function () {
  const file = this.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("لطفاً فقط تصویر انتخاب کن.");
    this.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert("حجم تصویر باید حداکثر ۵ مگابایت باشد.");
    this.value = "";
    return;
  }

  if (imageUrl) {
    URL.revokeObjectURL(imageUrl);
  }

  imageUrl = URL.createObjectURL(file);

  image.src = imageUrl;
  image.hidden = false;
  placeholder.hidden = true;

  x = 0;
  y = 0;

  updateImage();

  showMessage("تصویر با موفقیت انتخاب شد.");
});

color.addEventListener("change", () => {
  shirtShape.setAttribute("fill", color.value);
});

scale.addEventListener("input", updateImage);
quantity.addEventListener("input", updatePrice);

// ===============================
// MOVE DESIGN
// ===============================

image.addEventListener("pointerdown", event => {
  if (image.hidden) return;

  dragging = true;

  startX = event.clientX - x;
  startY = event.clientY - y;

  image.setPointerCapture(event.pointerId);
});

image.addEventListener("pointermove", event => {
  if (!dragging) return;

  x = event.clientX - startX;
  y = event.clientY - startY;

  updateImage();
});

image.addEventListener("pointerup", () => {
  dragging = false;
});

image.addEventListener("pointercancel", () => {
  dragging = false;
});

// ===============================
// CREATE PREVIEW
// ===============================

async function createPreview() {
  if (image.hidden || !imageUrl) {
    throw new Error("تصویری انتخاب نشده است.");
  }

  const source = new Image();
  source.src = imageUrl;

  await new Promise((resolve, reject) => {
    source.onload = resolve;
    source.onerror = reject;
  });

  const canvas = document.createElement("canvas");

  canvas.width = 960;
  canvas.height = 1020;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Canvas در دسترس نیست.");
  }

  ctx.fillStyle = "#f3f3f3";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const path = new Path2D(
    "M95 35 L130 15 Q160 48 190 15 L225 35 L300 90 " +
    "L265 155 L235 135 L235 320 L85 320 L85 135 " +
    "L55 155 L20 90 Z"
  );

  ctx.save();
  ctx.scale(3, 3);

  ctx.fillStyle = color.value;
  ctx.strokeStyle = "#ccc";
  ctx.lineWidth = 3;

  ctx.fill(path);
  ctx.stroke(path);

  ctx.beginPath();
  ctx.ellipse(160, 28, 30, 20, 0, 0, Math.PI);
  ctx.stroke();

  ctx.save();

  ctx.beginPath();
  ctx.rect(90, 100, 140, 170);
  ctx.clip();

  const factor = Number(scale.value) / 100;
  const w = 100 * factor;
  const h = 100 * factor;

  ctx.translate(160 + x, 185 + y);

  ctx.drawImage(
    source,
    -w / 2,
    -h / 2,
    w,
    h
  );

  ctx.restore();
  ctx.restore();

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("ساخت تصویر ناموفق بود."));
      }
    }, "image/png");
  });
}

// ===============================
// SAVE DESIGN
// ===============================

$("saveDesign").addEventListener("click", async () => {
  try {
    const blob = await createPreview();

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "gapino-design.png";

    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 3000);

    showMessage("پیش‌نمایش ذخیره شد.");

  } catch (error) {
    showMessage(error.message || "ذخیره پیش‌نمایش ناموفق بود.");
  }
});

// ===============================
// ADD TO CART
// ===============================

$("addToCart").addEventListener("click", async () => {
  if (image.hidden || !imageUrl) {
    alert("ابتدا تصویر طرحت را انتخاب کن.");
    return;
  }

  try {
    const blob = await createPreview();

    const previewData = await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;

      reader.readAsDataURL(blob);
    });

    const count = Math.max(
      1,
      Math.min(20, Math.floor(Number(quantity.value) || 1))
    );

    const item = {
      id: makeId(),
      name: "تی‌شرت سفارشی",
      color: color.value,
      colorName: color.options[color.selectedIndex].text,
      size: size.value,
      quantity: count,
      price: BASE_PRICE,
      preview: previewData
    };

    cart.push(item);

    if (!saveCart()) {
      cart.pop();
      return;
    }

    renderCart();

    showMessage("محصول به سبد خرید اضافه شد.");

  } catch (error) {
    showMessage(error.message || "افزودن محصول ناموفق بود.");
  }
});

// ===============================
// CLEAR CART
// ===============================

$("clearCart").addEventListener("click", () => {
  if (!cart.length) return;

  if (!confirm("تمام محصولات سبد حذف شوند؟")) return;

  cart = [];

  saveCart();
  renderCart();
});

// ===============================
// IMAGE DATA CONVERSION
// ===============================

async function previewToBlob(dataUrl) {
  if (
    typeof dataUrl !== "string" ||
    !dataUrl.startsWith("data:image/")
  ) {
    throw new Error("پیش‌نمایش یکی از محصولات معتبر نیست.");
  }

  const response = await fetch(dataUrl);
  const blob = await response.blob();

  if (!blob.type.startsWith("image/")) {
    throw new Error("فرمت تصویر معتبر نیست.");
  }

  if (blob.size > 5 * 1024 * 1024) {
    throw new Error("حجم پیش‌نمایش یک محصول بیشتر از ۵ مگابایت است.");
  }

  return blob;
}

// ===============================
// SEND ORDER TO CLOUDFLARE
// ===============================

async function createOrder() {
  const name = $("customerName").value.trim();
  const phone = $("customerPhone").value.trim();
  const address = $("customerAddress").value.trim();
  const description = $("customerDescription").value.trim();

  if (!name || !phone || !address) {
    alert("اطلاعات ضروری را کامل کن.");
    return;
  }

  if (phone.length < 8 || phone.length > 20) {
    alert("شماره تماس را بررسی کن.");
    return;
  }

  if (!cart.length) {
    alert("سبد خرید خالی است.");
    return;
  }

  const total = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const submitButton = $("checkoutForm")
    .querySelector('button[type="submit"]');

  const originalText = submitButton.textContent;

  try {
    submitButton.disabled = true;
    submitButton.textContent = "در حال آماده‌سازی تصاویر...";

    const formData = new FormData();

    const items = cart.map(item => ({
      id: item.id,
      name: item.name,
      color: item.color,
      colorName: item.colorName,
      size: item.size,
      quantity: item.quantity,
      price: item.price
    }));

    const orderData = {
      customerName: name,
      customerPhone: phone,
      customerAddress: address,
      customerDescription: description,
      total,
      items
    };

    formData.append("order", JSON.stringify(orderData));

    let totalImageSize = 0;

    for (let i = 0; i < cart.length; i++) {
      const item = cart[i];

      if (!item.preview) {
        throw new Error("پیش‌نمایش یکی از محصولات موجود نیست.");
      }

      const blob = await previewToBlob(item.preview);

      totalImageSize += blob.size;

      if (totalImageSize > 20 * 1024 * 1024) {
        throw new Error("حجم مجموع تصاویر بیشتر از ۲۰ مگابایت است.");
      }

      formData.append(
        "image_" + i,
        blob,
        "gapino-" + item.id + ".png"
      );
    }

    submitButton.textContent = "در حال ثبت سفارش...";

    const response = await fetch(
      API_URL + "/orders",
      {
        method: "POST",
        body: formData
      }
    );

    let result;

    try {
      result = await response.json();
    } catch {
      throw new Error("پاسخ سرور قابل خواندن نیست.");
    }

    if (!response.ok || !result.success) {
      throw new Error(result.error || "ثبت سفارش ناموفق بود.");
    }

    cart = [];

    saveCart();
    renderCart();

    $("checkoutForm").reset();

    const resultBox = $("orderResult");
    resultBox.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "سفارش با موفقیت ثبت شد!";

    const number = document.createElement("p");
    number.textContent =
      "شماره سفارش: " +
      (result.orderId || result.id || "ثبت‌شده");

    const totalText = document.createElement("strong");
    totalText.textContent = "مجموع: " + money(total);

    const note = document.createElement("p");
    note.textContent =
      "سفارش و تصاویر آن به سرور فروشگاه ارسال شدند.";

    resultBox.append(
      heading,
      number,
      totalText,
      note
    );

    resultBox.scrollIntoView({
      behavior: "smooth"
    });

  } catch (error) {
    alert(
      error.message ||
      "ارتباط با سرور برقرار نشد. دوباره تلاش کن."
    );

  } finally {
    submitButton.disabled = false;
    submitButton.textContent = originalText;
  }
}

// ===============================
// CHECKOUT FORM
// ===============================

$("checkoutForm").addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    if (!cart.length) {
      alert("ابتدا محصولی به سبد خرید اضافه کن.");
      return;
    }

    await createOrder();
  }
);

// ===============================
// ADMIN HELPERS
// ===============================

function parseOrderItems(order) {
  if (Array.isArray(order.items)) {
    return order.items;
  }

  try {
    const parsed = JSON.parse(order.items_json || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function addText(parent, tag, value) {
  const element = document.createElement(tag);
  element.textContent = value ?? "";
  parent.appendChild(element);
  return element;
}

function addOrderImage(parent, url) {
  if (!url || typeof url !== "string") return;

  const img = document.createElement("img");

  img.src = url;
  img.alt = "تصویر سفارش";
  img.loading = "lazy";
  img.style.width = "150px";
  img.style.maxWidth = "100%";
  img.style.borderRadius = "10px";
  img.style.margin = "8px";

  parent.appendChild(img);
}

// ===============================
// LOAD CLOUD ORDERS
// ===============================

async function loadCloudOrders() {
  if (!adminToken) {
    adminToken = prompt("توکن مدیریت را وارد کن:");

    if (!adminToken) {
      return;
    }
  }

  const panel = $("adminPanel");

  panel.replaceChildren();
  addText(panel, "p", "در حال دریافت سفارش‌ها...");

  try {
    const response = await fetch(API_URL + "/orders", {
      method: "GET",
      headers: {
        "Authorization": "Bearer " + adminToken
      }
    });

    const result = await response.json();

    if (response.status === 401 || response.status === 403) {
      adminToken = null;
      throw new Error("توکن مدیریت اشتباه است یا دسترسی ندارید.");
    }

    if (!response.ok || !result.success) {
      throw new Error(result.error || "دریافت سفارش‌ها ناموفق بود.");
    }

    cloudOrders = Array.isArray(result.orders)
      ? result.orders
      : [];

    renderAdmin();

  } catch (error) {
    panel.replaceChildren();

    addText(
      panel,
      "p",
      error.message || "خطا در دریافت سفارش‌ها."
    );

    const retry = document.createElement("button");
    retry.textContent = "تلاش دوباره";

    retry.addEventListener("click", loadCloudOrders);

    panel.appendChild(retry);
  }
}

// ===============================
// UPDATE ORDER STATUS
// ===============================

async function updateCloudOrderStatus(orderId, status, select) {
  if (!adminToken) return;

  select.disabled = true;

  try {
    const response = await fetch(
      API_URL + "/orders/" + encodeURIComponent(orderId),
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + adminToken
        },
        body: JSON.stringify({ status })
      }
    );

    const result = await response.json();

    if (response.status === 401 || response.status === 403) {
      adminToken = null;
      throw new Error("توکن مدیریت معتبر نیست.");
    }

    if (!response.ok || !result.success) {
      throw new Error(result.error || "تغییر وضعیت ناموفق بود.");
    }

    const order = cloudOrders.find(
      item => String(item.id) === String(orderId)
    );

    if (order) {
      order.status = status;
    }

    alert("وضعیت سفارش تغییر کرد.");

  } catch (error) {
    alert(error.message || "خطا در تغییر وضعیت.");
    await loadCloudOrders();

  } finally {
    select.disabled = false;
  }
}

// ===============================
// RENDER ADMIN PANEL
// ===============================

function renderAdmin() {
  const panel = $("adminPanel");

  if (!panel) return;

  panel.replaceChildren();

  addText(panel, "h2", "مدیریت سفارش‌های فروشگاه");

  const refresh = document.createElement("button");
  refresh.textContent = "بارگذاری دوباره سفارش‌ها";
  refresh.addEventListener("click", loadCloudOrders);

  const logout = document.createElement("button");
  logout.textContent = "خروج از مدیریت";

  logout.addEventListener("click", () => {
    adminToken = null;
    cloudOrders = [];
    panel.replaceChildren();

    addText(panel, "p", "از پنل مدیریت خارج شدی.");
  });

  panel.append(refresh, logout);

  addText(
    panel,
    "p",
    "تعداد سفارش‌ها: " + cloudOrders.length
  );

  if (!cloudOrders.length) {
    addText(panel, "p", "هنوز سفارشی ثبت نشده است.");
    return;
  }

  cloudOrders.forEach(order => {
    const card = document.createElement("div");
    card.className = "cart-item";

    const id = order.id || "بدون شناسه";

    addText(card, "h3", "سفارش " + id);

    addText(
      card,
      "p",
      "مشتری: " + (order.customer_name || "")
    );

    addText(
      card,
      "p",
      "تلفن: " + (order.customer_phone || "")
    );

    addText(
      card,
      "p",
      "آدرس: " + (order.customer_address || "")
    );

    addText(
      card,
      "p",
      "توضیحات: " + (order.description || "")
    );

    addText(
      card,
      "strong",
      "مبلغ: " + money(order.total)
    );

    addText(
      card,
      "p",
      "تاریخ ثبت: " + (order.created_at || "")
    );

    addText(card, "h4", "محصولات سفارش");

    const items = parseOrderItems(order);

    items.forEach(item => {
      const itemBox = document.createElement("div");

      addText(itemBox, "p", item.name || "تی‌شرت سفارشی");

      addText(
        itemBox,
        "p",
        `رنگ: ${item.colorName || item.color || ""} | سایز: ${item.size || ""} | تعداد: ${item.quantity || 1}`
      );

      addOrderImage(
        itemBox,
        item.imageUrl || order.image_url
      );

      card.appendChild(itemBox);
    });

    if (!items.length && order.image_url) {
      addOrderImage(card, order.image_url);
    }

    addText(card, "label", "وضعیت سفارش");

    const select = document.createElement("select");

    statuses.forEach(status => {
      const option = document.createElement("option");

      option.value = status;
      option.textContent = status;

      select.appendChild(option);
    });

    const currentStatus = order.status || statuses[0];

    select.value = statuses.includes(currentStatus)
      ? currentStatus
      : statuses[0];

    select.addEventListener("change", () => {
      updateCloudOrderStatus(
        order.id,
        select.value,
        select
      );
    });

    card.appendChild(select);
    panel.appendChild(card);
  });
}

// ===============================
// ADMIN BUTTON
// ===============================

const adminButton = $("showAdmin");

if (adminButton) {
  adminButton.addEventListener("click", async () => {
    const panel = $("adminPanel");

    if (!panel) return;

    panel.hidden = !panel.hidden;

    if (!panel.hidden) {
      await loadCloudOrders();

      panel.scrollIntoView({
        behavior: "smooth"
      });
    }
  });
}

// ===============================
// INITIALIZE
// ===============================

cart = readCart();

renderCart();
updatePrice();

shirtShape.setAttribute("fill", color.value);
