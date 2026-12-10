import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const db = new PrismaClient();

async function main() {
  const email = 'admin@restaurantos.local';

  await db.user.upsert({
    where: { email },
    update: {},
    create: {
      name: 'Demo Owner',
      email,
      passwordHash: await bcrypt.hash('ChangeMe123!', 12),
      role: 'OWNER',
    },
  });

  const categories = [
    ['Main Course', 1],
    ['Appetizer', 2],
    ['Dessert', 3],
    ['Beverage', 4],
  ] as const;

  for (const [name, sortOrder] of categories) {
    await db.menuCategory.upsert({
      where: { name },
      update: { sortOrder },
      create: { name, sortOrder },
    });
  }

  const menuItems = [
    {
      name: 'Nasi Goreng',
      category: 'Main Course',
      price: 28000,
      description: 'Nasi goreng spesial dengan bumbu khas dan pelengkap.',
      imageUrl:
        'https://i.pinimg.com/1200x/b2/31/9b/b2319bd02a85d4bcb9f1b36c6759c862.jpg',
    },
    {
      name: 'Es Teh Manis',
      category: 'Beverage',
      price: 8000,
      description: 'Teh manis dingin yang menyegarkan.',
      imageUrl:
        'https://i.pinimg.com/736x/fd/0b/34/fd0b347a94a16150a88f9f457969cf34.jpg',
    },
    {
      name: 'Steak Salmon',
      category: 'Main Course',
      price: 65000,
      description: 'Steak salmon dengan sajian pendamping.',
      imageUrl:
        'https://i.pinimg.com/736x/91/dd/7c/91dd7c0ef555fc5dd342d49fb5ccdc37.jpg',
    },
    {
      name: 'Ayam Bakar',
      category: 'Main Course',
      price: 35000,
      description: 'Ayam bakar berbumbu dengan cita rasa gurih.',
      imageUrl:
        'https://i.pinimg.com/736x/3e/97/4d/3e974d9b34bb395bbd9ac7af50a9ec41.jpg',
    },
  ];

  for (const item of menuItems) {
    const category = await db.menuCategory.findUniqueOrThrow({
      where: { name: item.category },
    });

    const existingItem = await db.menuItem.findFirst({
      where: {
        name: item.name,
        category: item.category,
      },
    });

    if (existingItem) {
      await db.menuItem.update({
        where: { id: existingItem.id },
        data: {
          ...item,
          categoryId: category.id,
        },
      });
    } else {
      await db.menuItem.create({
        data: {
          ...item,
          categoryId: category.id,
        },
      });
    }
  }

  if (!(await db.restaurantTable.count())) {
    await db.restaurantTable.createMany({
      data: [
        { name: 'A1', capacity: 2 },
        { name: 'A2', capacity: 2 },
        { name: 'B1', capacity: 4 },
        { name: 'B2', capacity: 4 },
      ],
    });
  }

  if (!(await db.inventoryItem.count())) {
    await db.inventoryItem.createMany({
      data: [
        { name: 'Beras', sku: 'ING-001', quantity: 25, unit: 'kg', reorderLevel: 5 },
        { name: 'Ayam', sku: 'ING-002', quantity: 12, unit: 'kg', reorderLevel: 4 },
      ],
    });
  }

  if (!(await db.order.count())) {
    await db.order.createMany({
      data: [
        {
          orderNumber: 'ORD-1001',
          customerName: 'Walk-in Customer',
          total: 63000,
          status: 'COMPLETED',
        },
        {
          orderNumber: 'ORD-1002',
          customerName: 'Table 04',
          total: 35000,
          status: 'PREPARING',
        },
      ],
    });
  }

  console.log('Seed completed. Demo menu items are created or updated.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
