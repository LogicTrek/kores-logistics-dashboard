import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { getUserVisibility, normalizeVisibility } from '../utils/visibility.js';

const loginSchema = z.object({
  email: z.string().email().transform((v) => v.toLowerCase()),
  password: z.string().min(1),
});

const visibilityInputSchema = z.object({
  mode: z.enum(['ALL', 'RESTRICTED']).optional(),
  allowedDestinations: z.array(z.string()).optional(),
  allowedConsignees: z.array(z.string()).optional(),
  allowedDatasetIds: z.array(z.string()).optional(),
  allowedShipmentIds: z.array(z.string()).optional(),
  hiddenShipmentIds: z.array(z.string()).optional(),
});

export async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Enter a valid email and password.' });
  }
  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    include: { visibility: true },
  });
  if (!user || !user.isActive || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    return res.status(401).json({ message: 'Incorrect email or password.' });
  }
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      visibility: normalizeVisibility(user.visibility, user.role),
    },
  });
}

export async function me(req, res) {
  const visibility = await getUserVisibility(req.user.id, req.user.role);
  res.json({ user: { ...req.user, visibility } });
}

export async function createEmployee(req, res) {
  const schema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().email().transform((v) => v.toLowerCase()),
    password: z.string().min(12).max(100),
    role: z.enum(['ADMIN', 'EMPLOYEE', 'CLIENT']).default('EMPLOYEE'),
    visibility: visibilityInputSchema.optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid user details.', errors: parsed.error.flatten() });
  }
  const { password, visibility: visInput, ...userData } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 12);
  const defaultMode = userData.role === 'CLIENT' ? 'RESTRICTED' : 'ALL';
  const visData = {
    mode: visInput?.mode || defaultMode,
    allowedDestinations: visInput?.allowedDestinations || [],
    allowedConsignees: visInput?.allowedConsignees || [],
    allowedDatasetIds: visInput?.allowedDatasetIds || [],
    allowedShipmentIds: visInput?.allowedShipmentIds || [],
    hiddenShipmentIds: visInput?.hiddenShipmentIds || [],
  };

  try {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { ...userData, passwordHash },
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
      });
      const vis = await tx.userVisibility.create({
        data: { userId: created.id, ...visData },
      });
      return { ...created, visibility: normalizeVisibility(vis, created.role) };
    });
    res.status(201).json({ user });
  } catch (e) {
    if (e.code === 'P2002') {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    throw e;
  }
}

export async function listUsers(req, res) {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      visibility: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
      visibility: normalizeVisibility(u.visibility, u.role),
    })),
  });
}

export async function updateUser(req, res) {
  const schema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    role: z.enum(['ADMIN', 'EMPLOYEE', 'CLIENT']).optional(),
    isActive: z.boolean().optional(),
    password: z.string().min(12).max(100).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid update payload.', errors: parsed.error.flatten() });
  }

  const targetId = req.params.id;
  const existing = await prisma.user.findUnique({ where: { id: targetId } });
  if (!existing) return res.status(404).json({ message: 'User not found.' });

  if (targetId === req.user.id) {
    if (parsed.data.role && parsed.data.role !== 'ADMIN') {
      return res.status(400).json({ message: 'You cannot demote your own administrator role.' });
    }
    if (parsed.data.isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own account.' });
    }
  }

  const updateData = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.role !== undefined) updateData.role = parsed.data.role;
  if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;
  if (parsed.data.password !== undefined) {
    updateData.passwordHash = await bcrypt.hash(parsed.data.password, 12);
  }

  const updated = await prisma.user.update({
    where: { id: targetId },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      visibility: true,
    },
  });

  res.json({
    user: {
      ...updated,
      visibility: normalizeVisibility(updated.visibility, updated.role),
    },
  });
}

export async function updateUserVisibility(req, res) {
  const parsed = visibilityInputSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid visibility settings.', errors: parsed.error.flatten() });
  }

  const targetId = req.params.id;
  const targetUser = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true, role: true } });
  if (!targetUser) return res.status(404).json({ message: 'User not found.' });

  const data = {
    mode: parsed.data.mode || (targetUser.role === 'CLIENT' ? 'RESTRICTED' : 'ALL'),
    allowedDestinations: parsed.data.allowedDestinations || [],
    allowedConsignees: parsed.data.allowedConsignees || [],
    allowedDatasetIds: parsed.data.allowedDatasetIds || [],
    allowedShipmentIds: parsed.data.allowedShipmentIds || [],
    hiddenShipmentIds: parsed.data.hiddenShipmentIds || [],
  };

  const vis = await prisma.userVisibility.upsert({
    where: { userId: targetId },
    create: { userId: targetId, ...data },
    update: data,
  });

  res.json({ visibility: normalizeVisibility(vis, targetUser.role) });
}

export async function getVisibilityOptions(req, res) {
  const [datasets, shipments] = await Promise.all([
    prisma.dataset.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, fileName: true, recordCount: true, createdAt: true },
    }),
    prisma.shipment.findMany({
      where: { isExcluded: false },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        datasetId: true,
        containerNumber: true,
        billOfLading: true,
        invoiceNumber: true,
        carrier: true,
        destination: true,
        status: true,
        data: true,
      },
      take: 20000,
    }),
  ]);

  const destinationSet = new Set();
  const consigneeSet = new Set();
  const shipmentSummaries = shipments.map((s) => {
    if (s.destination) destinationSet.add(s.destination);
    const consignee = s.data?.consignee ? String(s.data.consignee).trim() : '';
    if (consignee) consigneeSet.add(consignee);
    return {
      id: s.id,
      datasetId: s.datasetId,
      containerNumber: s.containerNumber,
      billOfLading: s.billOfLading,
      invoiceNumber: s.invoiceNumber,
      carrier: s.carrier,
      destination: s.destination,
      consignee: consignee || null,
      status: s.status,
    };
  });

  res.json({
    destinations: Array.from(destinationSet).sort(),
    consignees: Array.from(consigneeSet).sort(),
    datasets,
    shipments: shipmentSummaries,
  });
}
