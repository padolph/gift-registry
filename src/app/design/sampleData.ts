import type { NavItem } from '@/components/AppNav';
import type { OwnerItem, ShopperItem } from '@/lib/listViews';
import type { Wrap } from '@/lib/wraps';

/** Invented people and gifts for reviewing the design. */

export const nav: NavItem[] = [
  { label: 'Events', href: '/design/events', icon: 'gift' },
  { label: 'Shopping', href: '/design/shopping', icon: 'bag' },
  { label: 'Admin', href: '/design/later?section=admin', icon: 'people' },
  { label: 'Account', href: '/design/later?section=account', icon: 'person' },
];

interface SampleEvent {
  name: string;
  date: string;
  wrap: Wrap;
  detail: string;
}

export const events: SampleEvent[] = [
  { name: 'Nora’s birthday', date: '2027-03-14', wrap: 'confetti', detail: 'Nora has a list' },
  { name: 'Christmas 2027', date: '2027-12-25', wrap: 'pine', detail: 'Everyone has a list' },
  { name: 'Grandma’s 80th', date: '2027-06-05', wrap: 'stripe', detail: 'Grandma June has a list' },
  { name: 'New Year’s swap', date: '2027-12-31', wrap: 'stars', detail: 'Everyone has a list' },
];

interface SamplePerson {
  name: string;
  gifts: number;
  bought: number;
}

export const people: SamplePerson[] = [
  { name: 'Nora', gifts: 5, bought: 3 },
  { name: 'Grandma June', gifts: 4, bought: 1 },
  { name: 'Theo', gifts: 9, bought: 0 },
  { name: 'Marcus', gifts: 0, bought: 0 },
];

export const norasItems: ShopperItem[] = [
  {
    id: '1',
    name: 'Stoneware mug',
    description: 'The big one, in slate blue',
    link: 'https://www.pottery.example/mugs/slate',
    priceCents: 3200,
    comment: null,
    purchase: { status: 'available' },
  },
  {
    id: '2',
    name: 'Field guide to western birds',
    description: 'Second edition, paperback',
    link: 'https://books.example/western-birds',
    priceCents: 2450,
    comment: 'A used copy is great too',
    purchase: { status: 'bought-by-someone-else' },
  },
  {
    id: '3',
    name: 'Wool hiking socks',
    description: 'Women’s medium, any color but white',
    link: null,
    priceCents: null,
    comment: null,
    purchase: { status: 'bought-by-you', pricePaidCents: 1850, notice: 'changed' },
  },
  {
    id: '4',
    name: 'Climbing gym day pass',
    description: 'For two, so I can bring a friend',
    link: null,
    priceCents: 4800,
    comment: null,
    purchase: { status: 'available' },
  },
  {
    id: '5',
    name: 'Watercolor travel set',
    description: 'Twelve colors with a water brush',
    link: 'https://art.example/travel-set',
    priceCents: 3900,
    comment: null,
    purchase: { status: 'bought-by-you', pricePaidCents: 3515, notice: null },
  },
];

export const myItems: OwnerItem[] = [
  {
    id: '1',
    name: 'Cast iron skillet',
    description: '10 inch, pre-seasoned',
    link: 'https://kitchen.example/skillet-10',
    priceCents: 3495,
    comment: null,
  },
  {
    id: '2',
    name: 'Headlamp',
    description: 'Rechargeable, for camping',
    link: null,
    priceCents: 4500,
    comment: 'Red light mode would be nice',
  },
  {
    id: '3',
    name: 'Coffee beans',
    description: 'Whole bean, medium roast',
    link: null,
    priceCents: null,
    comment: null,
  },
];

export const shopping = [
  {
    event: 'Christmas 2027',
    wrap: 'pine' as const,
    people: [
      { name: 'Nora', totalCents: 5365, gifts: [['Watercolor travel set', 3515], ['Wool hiking socks', 1850]] as const },
      { name: 'Grandma June', totalCents: 6200, gifts: [['Garden kneeler', 6200]] as const },
    ],
  },
  {
    event: 'Grandma’s 80th',
    wrap: 'stripe' as const,
    people: [{ name: 'Grandma June', totalCents: 4000, gifts: [['Framed family photo', 4000]] as const }],
  },
];
