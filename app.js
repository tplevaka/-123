import express from 'express';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const categoryLabels = {
  sale: '📦 Продаж',
  service: '🔧 Послуги',
  job: '💼 Робота',
  other: '📌 Інше'
};

const formatDate = (date) => {
  return new Intl.DateTimeFormat('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date(date));
};

app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.get('/', async (req, res, next) => {
  try {
    const { search = '', sort = 'newest', page = '1' } = req.query;
    const searchTerm = typeof search === 'string' ? search.trim() : '';
    const sortOrder = sort === 'oldest' ? 'asc' : 'desc';
    const pageNum = Math.max(1, Number(page) || 1);
    const perPage = 10;
    const skip = (pageNum - 1) * perPage;

    const where = searchTerm
      ? { title: { contains: searchTerm } }
      : {};

    const [announcements, total] = await Promise.all([
      prisma.announcement.findMany({
        where,
        orderBy: { createdAt: sortOrder },
        skip,
        take: perPage
      }),
      prisma.announcement.count({ where })
    ]);

    const totalPages = Math.max(1, Math.ceil(total / perPage));

    res.render('index', {
      announcements,
      search: searchTerm,
      sort,
      currentPage: pageNum,
      totalPages,
      categoryLabels,
      formatDate
    });
  } catch (error) {
    next(error);
  }
});

app.get('/announcements', (req, res) => {
  res.render('new', {
    errors: {},
    data: null
  });
});

app.post('/announcements', async (req, res, next) => {
  try {
    const { title, description, price, category, contactInfo } = req.body;
    const errors = {};

    if (!title || title.trim().length < 5) {
      errors.title = 'Назва має бути не менше 5 символів';
    }

    if (!description || description.trim().length < 10) {
      errors.description = 'Опис має бути не менше 10 символів';
    }

    if (!price || isNaN(price) || Number(price) <= 0) {
      errors.price = 'Ціна має бути додатним числом';
    }

    const validCategories = ['sale', 'service', 'job', 'other'];
    if (!validCategories.includes(category)) {
      errors.category = 'Оберіть категорію';
    }

    if (!contactInfo || contactInfo.trim().length < 5) {
      errors.contactInfo = 'Контакти мають бути не менше 5 символів';
    }

    if (Object.keys(errors).length > 0) {
      return res.render('new', {
        errors,
        data: req.body
      });
    }

    const announcement = await prisma.announcement.create({
      data: {
        title: title.trim(),
        description: description.trim(),
        price: Number(price),
        category,
        contactInfo: contactInfo.trim()
      }
    });

    res.redirect(`/announcements/${announcement.id}`);
  } catch (error) {
    next(error);
  }
});

app.get('/announcements/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const announcement = await prisma.announcement.findUnique({ where: { id } });

    if (!announcement) {
      return res.status(404).render('404');
    }

    res.render('announcement', {
      announcement,
      categoryLabels,
      formatDate
    });
  } catch (error) {
    next(error);
  }
});

app.delete('/announcements/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await prisma.announcement.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => {
  res.status(404).render('404');
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error');
});

app.listen(PORT, () => {
  console.log(`Server running: http://localhost:${PORT}`);
});
