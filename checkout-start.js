/* Shared by every product page. A product page calls PawnoteCheckout.start(...) from its pay button.
   The checkout page reads the product's name, image and price from config.js, so a new product
   needs no change to checkout.html.

   PawnoteCheckout.start({
     product: 'id-from-config',        // the id of the product in config.js
     code: 'text-your-page-reads',     // whatever your page needs to rebuild the customer's gift from the link (after #l=)
     summary: 'Letter for Anna',       // one short line shown in the order summary
     details: { 'Label': 'value', ... } // what the customer filled in; saved to your Google Sheet (Orders tab)
     image: 'data:image/jpeg;base64,...' // only for photo products: the (already shrunk) photo. The server stores it and the link opens it.
     meta: { ... }                      // only for photo products: small extra settings saved with the photo (names, look)
   })
   Returns { opened: true/false }. */
(function () {
  function newOrderId() {
    var a = new Uint8Array(8), ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = 'PN-';
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256); }
    for (var j = 0; j < 8; j++) out += ch.charAt(a[j] % ch.length);
    return out;
  }
  window.PawnoteCheckout = {
    start: function (o) {
      var order = { id: newOrderId(), product: o.product, code: o.code, summary: o.summary || '', details: o.details || {}, letter: o.letter || null,
        kind: o.image ? 'image' : 'letter', meta: o.meta || null, t: Date.now() };
      try {
        /* a photo is too big for the order record, so it is kept under its own key and read by the checkout page */
        if (o.image) localStorage.setItem('pawnote-img-v1', JSON.stringify({ id: order.id, data: o.image }));
        else localStorage.removeItem('pawnote-img-v1');
        localStorage.setItem('pawnote-order-v1', JSON.stringify(order));
      } catch (e) { return { opened: false, error: 'storage' }; }
      window.location.href = 'checkout.html';   // same tab
      return { opened: true };
    }
  };
})();
