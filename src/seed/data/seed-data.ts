import * as bcrypt from 'bcrypt';

interface SeedProduct {
  description: string;
  images: string[];
  stock: number;
  price: number;
  costPrice: number;
  units: ValidUnits[];
  slug: string;
  tags: string[];
  title: string;
  category: ValidCategories;
}

type ValidUnits = 'kg' | 'g' | 'L' | 'u';
type ValidCategories = 'ropa' | 'cosmetica' | 'regalos' | 'impresiones';

interface SeedUser {
  email: string;
  fullName: string;
  password: string;
  roles: string[];
}

interface SeedData {
  users: SeedUser[];
  products: SeedProduct[];
}

export const initialData: SeedData = {
  users: [
    {
      email: 'admin@negocio.com',
      fullName: 'Administrador',
      password: bcrypt.hashSync('Abc123', 10),
      roles: ['admin'],
    },
    {
      email: 'test1@google.com',
      fullName: 'Test Admin',
      password: bcrypt.hashSync('Abc123456', 10),
      roles: ['admin'],
    },
    {
      email: 'mama@negocio.com',
      fullName: 'Dueña',
      password: bcrypt.hashSync('Abc123', 10),
      roles: ['user', 'super'],
    },
  ],

  products: [
    {
      description: 'Remera clásica de algodón peinado, cuello redondo.',
      images: ['remera_algodon.jpg'],
      stock: 50,
      price: 15000,
      costPrice: 7500,
      units: ['u'],
      slug: 'remera_clasica_algodon',
      tags: ['ropa', 'hombre', 'remera'],
      title: 'Remera Clásica Hombre',
      category: 'ropa',
    },
    {
      description: 'Perfume importado 100ml, fragancia floral y dulce.',
      images: ['perfume_floral.jpg'],
      stock: 20,
      price: 65000,
      costPrice: 30000,
      units: ['u'],
      slug: 'perfume_floral_100ml',
      tags: ['cosmetica', 'perfume', 'mujer'],
      title: 'Perfume Floral 100ml',
      category: 'cosmetica',
    },
    {
      description: 'Ramo de rosas premium, ideal para aniversarios.',
      images: ['ramo_rosas.jpg'],
      stock: 5,
      price: 25000,
      costPrice: 12000,
      units: ['u'],
      slug: 'ramo_rosas_premium',
      tags: ['regalo', 'flores', 'aniversario'],
      title: 'Ramo de Rosas Premium',
      category: 'regalos',
    },
    {
      description: 'Fotocopias A4 blanco y negro, por unidad.',
      images: ['fotocopia_a4.jpg'],
      stock: 10000,
      price: 100,
      costPrice: 30,
      units: ['u'],
      slug: 'fotocopias_a4_byn',
      tags: ['impresion', 'copia', 'papeleria'],
      title: 'Fotocopia A4 B/N',
      category: 'impresiones',
    },
  ],
};
