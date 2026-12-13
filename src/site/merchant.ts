/* Structured data for shopping results: the shop (Organization) with its return policy, and each piece (Product) with its
   offer, delivery and return terms. Everything here is taken from the same data and wording as the pages, and
   tests/flows/structured-data.ts compares the two, so the markup cannot say something the page does not.
   Used at build time only; none of it reaches the browser bundle. */
import { METALS, STONES, TYPES } from '../data/catalogue';
import { IMAGES } from '../data/image-manifest';
import type { ImageId } from '../data/image-manifest';
import type { Piece } from '../types';

type Json = { [key: string]: unknown };

/** Set to false to publish the pages without price, delivery and return markup. The site is a concept store: nothing is for sale
    and no payment is taken. Search engines treat an offer as real, so leave this on only while that is acceptable. */
export const OFFERS = true;

export const orgId = (base: string) => base + '#organization';

/** The terms the piece page states: "Return it unworn within 60 days for a full refund", free resizing and returns for 60 days. */
const RETURN_DAYS = 60;
/** "Made to order in about three weeks, then sent by insured courier in 2 to 4 working days". */
const MADE_DAYS = 21;
const COURIER_DAYS: [number, number] = [2, 4];
/** Delivery is described for the United Kingdom: the atelier, courier and postcode check are all UK. */
const COUNTRY = 'GB';
const CURRENCY = 'GBP';

const returnPolicy = (base: string, link: string): Json => ({
  '@type': 'MerchantReturnPolicy',
  applicableCountry: COUNTRY,
  returnPolicyCountry: COUNTRY,
  returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
  merchantReturnDays: RETURN_DAYS,
  returnFees: 'https://schema.org/FreeReturn',
  refundType: 'https://schema.org/FullRefund',
  merchantReturnLink: link,
  '@id': base + '#returns',
});

const shipping = (): Json => ({
  '@type': 'OfferShippingDetails',
  shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: CURRENCY },
  shippingDestination: { '@type': 'DefinedRegion', addressCountry: COUNTRY },
  deliveryTime: {
    '@type': 'ShippingDeliveryTime',
    handlingTime: { '@type': 'QuantitativeValue', minValue: MADE_DAYS, maxValue: MADE_DAYS, unitCode: 'DAY' },
    transitTime: {
      '@type': 'QuantitativeValue',
      minValue: COURIER_DAYS[0],
      maxValue: COURIER_DAYS[1],
      unitCode: 'DAY',
    },
  },
});

export const organization = (base: string): Json => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': orgId(base),
  name: 'Auro',
  url: base,
  description:
    'Fine jewellery cut and set by hand in a small London atelier. A concept store by Amirreza Ashab.',
  address: { '@type': 'PostalAddress', addressLocality: 'London', addressCountry: COUNTRY },
  ...(OFFERS ? { hasMerchantReturnPolicy: returnPolicy(base, base + 'collection/') } : {}),
});

const photos = (base: string, id: string): string[] => {
  const info = IMAGES[id as ImageId];
  if (!info) return [];
  const widths = info.widths.filter(w => w >= 960);
  /* the largest file has no width in its name; the others do */
  return widths.map(w => base + 'img/' + id + (w === info.w ? '' : '-' + w) + '.webp').reverse();
};

export const product = (p: Piece, base: string, url: string): Json => {
  const stone = STONES[p.stone]?.name ?? p.stone;
  const metal = METALS[p.metal].name;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': url + '#product',
    name: p.name,
    sku: p.id,
    description: p.desc,
    image: photos(base, p.id),
    url,
    brand: { '@type': 'Brand', name: 'Auro' },
    category: TYPES[p.type],
    material: '18-carat gold',
    color: metal,
    additionalProperty: [
      { '@type': 'PropertyValue', name: 'Centre stone', value: `${stone}, ${p.ct}` },
      { '@type': 'PropertyValue', name: 'Metal', value: `${metal}, 18 carat, hallmarked 750` },
      { '@type': 'PropertyValue', name: 'Setting', value: p.setting },
    ],
    ...(OFFERS
      ? {
          offers: {
            '@type': 'Offer',
            url,
            price: p.price,
            priceCurrency: CURRENCY,
            availability: 'https://schema.org/InStock',
            itemCondition: 'https://schema.org/NewCondition',
            seller: { '@id': orgId(base) },
            shippingDetails: shipping(),
            hasMerchantReturnPolicy: returnPolicy(base, url),
          },
        }
      : {}),
  };
};

/** The collection page lists every piece by address, so a result can show the range. */
export const collectionList = (pieces: Piece[], base: string, url: string): Json => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Collection',
  url,
  isPartOf: { '@id': base + '#website' },
  mainEntity: {
    '@type': 'ItemList',
    numberOfItems: pieces.length,
    itemListElement: pieces.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: base + 'piece/' + p.id + '/',
      name: p.name,
    })),
  },
});
