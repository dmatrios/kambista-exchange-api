const mongoose = require('mongoose');
const { hash } = require('bcryptjs');

async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Este comando es para el entorno local.');
  const { MONGODB_URI, LOCAL_ADMIN_EMAIL, LOCAL_ADMIN_PASSWORD } = process.env;
  if (
    !MONGODB_URI ||
    !LOCAL_ADMIN_EMAIL ||
    !LOCAL_ADMIN_PASSWORD ||
    LOCAL_ADMIN_PASSWORD.length < 12
  ) {
    throw new Error(
      'Define MONGODB_URI, LOCAL_ADMIN_EMAIL y LOCAL_ADMIN_PASSWORD (al menos 12 caracteres) en .env.',
    );
  }
  await mongoose.connect(MONGODB_URI);
  const users = mongoose.connection.db.collection('users');
  const email = LOCAL_ADMIN_EMAIL.trim().toLowerCase();
  const existing = await users.findOne({ email });
  if (existing) {
    if (existing.rol !== 'admin')
      throw new Error(
        'Ese correo pertenece a una cuenta normal. Usa un correo dedicado de prueba.',
      );
    console.log('La cuenta administradora local ya existe:', email);
    return;
  }
  await users.insertOne({
    nombre: 'Administrador local',
    email,
    rol: 'admin',
    passwordHash: await hash(LOCAL_ADMIN_PASSWORD, 12),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  console.log('Cuenta administradora local creada:', email);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
