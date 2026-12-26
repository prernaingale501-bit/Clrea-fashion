import { configureStore, createSlice } from '@reduxjs/toolkit';
const shop = createSlice({
  name: 'shop',
  initialState: { cart: [], saved: [], search: '' },
  reducers: {
    replaceCart: (s, a) => {
      s.cart = a.payload.items.map((i) => ({
        ...i,
        qty: i.quantity,
        id: i.product.id,
      }));
    },
    replaceSaved: (s, a) => {
      s.saved = a.payload;
    },
    setSearch: (s, a) => {
      s.search = a.payload;
    },
  },
});
export const { replaceCart, replaceSaved, setSearch } = shop.actions;
export const store = configureStore({ reducer: { shop: shop.reducer } });
