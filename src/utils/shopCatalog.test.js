import { SHOP_ITEMS } from './shopCatalog';
import { PRODUCT_VARIANT_MAP } from './constants';
test('retail catalog and custom set singles match Shopify prices', () => {
  expect(SHOP_ITEMS).toHaveLength(9);
  SHOP_ITEMS.forEach(item => {
    const single = item.id.startsWith('single-');
    expect(item.pricing).toEqual(single ? { oneTime: 20, subscription: 15 } : item.id === 'bundle-6' ? { oneTime: 70, subscription: 60 } : { oneTime: 39.99, subscription: 29.99 });
    if (single) expect(PRODUCT_VARIANT_MAP[item.name].pricing).toEqual(item.pricing);
  });
});

test('the Nov 17, 2026 pre-order has ended: nothing in the shop is labelled as a pre-order', () => {
  expect(SHOP_ITEMS.filter(item => item.preorder)).toEqual([]);
});
