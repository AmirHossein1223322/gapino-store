
const photoInput = document.getElementById("photo");
const preview = document.getElementById("preview");
const placeholder = document.getElementById("placeholder");
const colorSelect = document.getElementById("color");
const sizeSelect = document.getElementById("size");
const quantityInput = document.getElementById("quantity");
const shirtBody = document.getElementById("shirtBody");

const orderButton = document.getElementById("order");
const checkoutButton = document.getElementById("checkout");

const message = document.getElementById("message");
const cartItems = document.getElementById("cartItems");
const cartCount = document.getElementById("cartCount");

let selectedPhoto = null;
let photoURL = null;
let cart = [];

photoInput.addEventListener("change", function () {
  const file = this.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("لطفاً یک عکس معتبر انتخاب کن.");
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    alert("حجم عکس باید کمتر از ۱۰ مگابایت باشد.");
    this.value = "";
    return;
  }

  selectedPhoto = file;

  if (photoURL) {
    URL.revokeObjectURL(photoURL);
  }

  photoURL = URL.createObjectURL(file);

  preview.src = photoURL;
  preview.style.display = "block";
  placeholder.style.display = "none";

  message.style.color = "green";
  message.textContent = "عکس با موفقیت انتخاب شد.";
});

colorSelect.addEventListener("change", function () {
  shirtBody.setAttribute("fill", this.value);
});

orderButton.addEventListener("click", function () {
  if (!selectedPhoto) {
    message.style.color = "red";
    message.textContent = "ابتدا عکس دلخواهت را انتخاب کن.";
    return;
  }

  const quantity = Number(quantityInput.value);

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    message.style.color = "red";
    message.textContent = "تعداد باید بین ۱ تا ۱۰ باشد.";
    return;
  }

  const order = {
    id: Date.now(),
    size: sizeSelect.value,
    color: colorSelect.options[colorSelect.selectedIndex].text,
    quantity: quantity,
    photoName: selectedPhoto.name,
    photoURL: photoURL
  };

  cart.push(order);

  renderCart();

  message.style.color = "green";
  message.textContent = "محصول به سبد خرید اضافه شد.";
});

function renderCart() {
  cartItems.innerHTML = "";

  if (cart.length === 0) {
    cartItems.textContent = "هنوز محصولی اضافه نشده است.";
  }

  cart.forEach(function (item) {
    const element = document.createElement("div");
    element.className = "cart-item";

    const details = document.createElement("p");
    details.textContent =
      "تیشرت | سایز " + item.size +
      " | رنگ " + item.color +
      " | تعداد " + item.quantity +
      " | عکس: " + item.photoName;

    element.appendChild(details);
    cartItems.appendChild(element);
  });

  const total = cart.reduce(function (sum, item) {
    return sum + item.quantity;
  }, 0);

  cartCount.textContent = total.toLocaleString("fa-IR");
}

checkoutButton.addEventListener("click", function () {
  if (cart.length === 0) {
    alert("سبد خرید شما خالی است.");
    return;
  }

  alert(
    "سفارش آزمایشی شما آماده است.\n" +
    "تعداد کل لباس‌ها: " +
    cart.reduce((sum, item) => sum + item.quantity, 0)
  );
});
