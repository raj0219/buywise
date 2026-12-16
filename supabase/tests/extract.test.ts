import { describe, it, expect } from 'vitest';
import { extractFromHtml, parsePrice } from '../functions/_shared/extract.ts';
import { normalizeUrl, extractUrls } from '../functions/_shared/url.ts';

const amazonHtml = `<html><head><title>Amazon.in: Sony WH-1000XM5</title>
<link rel="canonical" href="https://www.amazon.in/Sony-WH-1000XM5/dp/B09XS7JWHH" /></head><body>
<span id="productTitle" class="a-size-large">   Sony WH-1000XM5 Wireless Noise Cancelling Headphones   </span>
<div id="corePriceDisplay_desktop_feature_div"><span class="a-price priceToPay"><span class="a-offscreen">₹26,990.00</span></span>
<span class="a-price a-text-price"><span class="a-offscreen">₹34,990.00</span></span></div>
<img id="landingImage" src="https://m.media-amazon.com/images/I/small.jpg" data-old-hires="https://m.media-amazon.com/images/I/61big.jpg" data-a-dynamic-image='{"https://m.media-amazon.com/images/I/x.jpg":[500,500]}'>
</body></html>`;

const jsonLdHtml = `<html><head>
<meta property="og:title" content="OG title should lose">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"BreadcrumbList","itemListElement":[{"name":"Home"},{"name":"Men"},{"name":"Shoes"}]},
{"@type":"Product","name":"Air Runner 2 &amp; Co","image":["/img/runner.jpg"],"description":"Light shoe",
"offers":{"@type":"Offer","price":"8995.00","priceCurrency":"INR","availability":"https://schema.org/InStock"}}]}</script>
</head><body></body></html>`;

const ogOnly = `<html><head><meta property="og:title" content="Linen Shirt | Buy Online">
<meta property="og:image" content="//cdn.store.com/shirt.jpg"><meta property="og:site_name" content="Atelier">
<meta property="product:price:amount" content="49,95"><meta property="product:price:currency" content="EUR"></head></html>`;

const blocked = `<html><head><title>Robot Check</title></head><body>Enter the characters you see</body></html>`;
const noCurrency = `<html><head><meta property="og:title" content="Lamp"><meta property="product:price:amount" content="120"></head></html>`;
const myntraHtml = `<html><body><script>window.__myx = {"pdpData":{"name":"Roadster Men Shirt","price":{"mrp":1999,"discounted":899},"media":{"albums":[{"images":[{"imageURL":"https://assets.myntassets.com/s.jpg"}]}]}}}</script></body></html>`;

describe('extractFromHtml', () => {
  it('Amazon: displayed price (not MRP), hi-res image, canonical', () => {
    const e = extractFromHtml(amazonHtml, 'https://www.amazon.in/dp/B09XS7JWHH?tag=abc&ref=x');
    expect(e.title).toBe('Sony WH-1000XM5 Wireless Noise Cancelling Headphones');
    expect(e.price).toBe('26990.00'); expect(e.currency).toBe('INR');
    expect(e.image_url).toBe('https://m.media-amazon.com/images/I/61big.jpg');
    expect(e.store_name).toBe('Amazon');
    expect(e.normalized_url).toBe('https://amazon.in/dp/B09XS7JWHH');
    expect(e.complete).toBe(true);
  });
  it('JSON-LD @graph Product wins over OG, resolves relative image, decodes entities, category from breadcrumb', () => {
    const e = extractFromHtml(jsonLdHtml, 'https://www.nike.com/in/t/air-runner');
    expect(e.title).toBe('Air Runner 2 & Co');
    expect(e.image_url).toBe('https://www.nike.com/img/runner.jpg');
    expect(e.price).toBe('8995.00'); expect(e.currency).toBe('INR');
    expect(e.availability).toBe('InStock'); expect(e.category).toBe('Fashion'); expect(e.store_name).toBe('Nike');
  });
  it('Open Graph fallback with decimal comma and protocol-relative image', () => {
    const e = extractFromHtml(ogOnly, 'https://shop.atelier.eu/p/1');
    expect(e.title).toBe('Linen Shirt'); expect(e.price).toBe('49.95'); expect(e.currency).toBe('EUR');
    expect(e.image_url).toBe('https://cdn.store.com/shirt.jpg');
  });
  it('Myntra embedded state', () => {
    const e = extractFromHtml(myntraHtml, 'https://www.myntra.com/shirts/roadster/123/buy');
    expect(e.title).toBe('Roadster Men Shirt'); expect(e.price).toBe('899'); expect(e.currency).toBe('INR');
  });
  it('bot wall is not saved as a product', () => {
    const e = extractFromHtml(blocked, 'https://www.amazon.in/dp/B000000001');
    expect(e.title).toBeNull(); expect(e.complete).toBe(false); expect(e.message).toMatch(/blocked/);
  });
  it('never assumes a currency', () => {
    const e = extractFromHtml(noCurrency, 'https://example.com/lamp');
    expect(e.price).toBeNull(); expect(e.missing).toContain('price');
  });
});

describe('parsePrice', () => {
  it.each([['₹1,29,900.00', '129900.00'], ['$1,299.99', '1299.99'], ['1.299,95 €', '1299.95'], ['49,95', '49.95'], ['1.299', '1299'], ['¥12,800', '12800'], ['CHF 89.–', '89'], ['free', null], ['0', null]])('%s → %s', (i, o) => expect(parsePrice(i)).toBe(o));
});

describe('urls', () => {
  it('normalizes tracking params and Flipkart pid', () => {
    expect(normalizeUrl('https://www.zara.com/in/en/shirt-p123.html?v1=9&utm_source=ig#x')).toBe('https://zara.com/in/en/shirt-p123.html?v1=9');
    expect(normalizeUrl('https://www.flipkart.com/apple-iphone/p/itm123?pid=MOB1&lid=L&marketplace=FLIPKART')).toBe('https://flipkart.com/apple-iphone/p/itm123?pid=MOB1');
  });
  it('pulls URLs out of shared text', () => {
    expect(extractUrls('Check this out! https://www.myntra.com/123/buy.')).toEqual(['https://www.myntra.com/123/buy']);
  });
});
