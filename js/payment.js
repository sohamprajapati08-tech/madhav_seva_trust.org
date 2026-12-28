document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('donation-payment-form');
  if (!form) return;

  const PAYMENT_API_BASE = 'https://madhav-seva-trust-payments.onrender.com';

  const amountInput = form.elements.namedItem('amount');
  const submitButton = form.querySelector('button[type="submit"]');
  const status = document.getElementById('donation-payment-status');
  let checkoutOpen = false;
  let verificationStarted = false;

  const showStatus = (message, kind = '') => {
    status.textContent = message;
    status.className = `form-status ${kind}`.trim();
  };

  const postJson = async (url, body) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Payment request failed (HTTP ${response.status}).`);
    return { data, status: response.status };
  };

  form.querySelector('[data-cms-collection="donation-amounts"]')?.addEventListener('click', event => {
    const button = event.target.closest('[data-amount]');
    if (!button) return;
    amountInput.value = button.dataset.amount;
    form.querySelectorAll('[data-amount]').forEach(item => item.classList.toggle('active', item === button));
  });
  amountInput.addEventListener('input', () => {
    form.querySelectorAll('[data-amount]').forEach(item => item.classList.remove('active'));
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (checkoutOpen) return;
    if (!form.reportValidity()) return;
    if (typeof window.Razorpay !== 'function') {
      showStatus('ચુકવણી સેવા લોડ થઈ નથી. થોડા સમય પછી ફરી પ્રયાસ કરો.', 'error');
      return;
    }

    checkoutOpen = true;
    verificationStarted = false;
    submitButton.disabled = true;
    showStatus('ચુકવણી માટે સુરક્ષિત order તૈયાર થઈ રહ્યો છે...');

    try {
      const { data: order } = await postJson(`${PAYMENT_API_BASE}/api/payments/order`, {
        amount: amountInput.value,
        name: form.elements.namedItem('name').value.trim(),
        phone: form.elements.namedItem('phone').value.trim(),
        email: form.elements.namedItem('email').value.trim(),
        purpose: form.elements.namedItem('purpose').value,
        note: form.elements.namedItem('note').value.trim()
      });

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: order.name,
        description: 'Donation to Madhav Seva Trust',
        order_id: order.orderId,
        prefill: {
          name: order.donor.name,
          email: order.donor.email,
          contact: order.donor.phone
        },
        theme: { color: '#b88a3b' },
        modal: {
          ondismiss: () => {
            if (checkoutOpen && !verificationStarted) {
              checkoutOpen = false;
              submitButton.disabled = false;
              showStatus('ચુકવણી પૂર્ણ થઈ ન હોય તો ફરી પ્રયાસ કરી શકો છો.');
            }
          }
        },
        handler: async result => {
          verificationStarted = true;
          showStatus('ચુકવણીની પુષ્ટિ ચકાસી રહ્યા છીએ...');
          try {
            const { data: verification } = await postJson(`${PAYMENT_API_BASE}/api/payments/verify`, {
              razorpay_order_id: result.razorpay_order_id,
              razorpay_payment_id: result.razorpay_payment_id,
              razorpay_signature: result.razorpay_signature
            });
            if (verification.status === 'captured') {
              showStatus('આભાર! તમારી ચુકવણી સફળતાપૂર્વક પુષ્ટિ થઈ.', 'success');
            } else {
              showStatus('ચુકવણી મળી છે, પણ તેની અંતિમ પુષ્ટિ બાકી છે. ફરીથી ચુકવણી ન કરો; થોડા સમય પછી સ્થિતિ તપાસો.');
            }
          } catch (error) {
            console.error('Razorpay payment verification failed:', error);
            showStatus(`ચુકવણીનો જવાબ મળ્યો છે, પુષ્ટિ બાકી છે. ફરીથી ચુકવણી ન કરો. Payment ID: ${result.razorpay_payment_id}`);
          } finally {
            checkoutOpen = false;
            submitButton.disabled = false;
          }
        }
      });

      checkout.on('payment.failed', event => {
        console.error('Razorpay checkout reported a failed payment.', {
          code: event.error?.code || 'unknown'
        });
        checkoutOpen = false;
        submitButton.disabled = false;
        showStatus('ચુકવણી પૂર્ણ થઈ શકી નથી. વિગતો ચકાસીને ફરી પ્રયાસ કરો અથવા બીજા payment methodનો ઉપયોગ કરો.', 'error');
      });
      checkout.open();
      showStatus('ચુકવણી Razorpayના સુરક્ષિત checkoutમાં પૂર્ણ કરો.');
    } catch (error) {
      console.error('Could not start Razorpay checkout:', error);
      showStatus(error.message || 'ચુકવણી શરૂ થઈ શકી નથી. ફરી પ્રયાસ કરો.', 'error');
      checkoutOpen = false;
      submitButton.disabled = false;
    }
  });
});
