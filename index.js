require("dotenv").config();
const express = require("express");
const app = express();
const { sequelize } = require("./models");
const cors = require('cors');
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");
const authRoute = require("./src/routes/authRoute");
const userRoute = require("./src/routes/userRoute");
const adminRoute = require("./src/routes/adminRoute");
const PORT = process.env.PORT || 3000;


app.use(cors({
  origin: 'http://localhost:5173',
  exposedHeaders: ['Authorization']
}));

app.use(express.json());

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Hello World',
      version: '1.0.0',
      contact:
      {
        name: "SHARELTER",
        email: "ajiboyekehinde194@gmail.com",
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
  },
  servers: [{ url: `http://localhost:${PORT}` }],
  apis: ['./src/routes*.js'], // files containing annotations as above
};
const specs = swaggerJsdoc(options);

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(specs));

app.get("/", (req, res) => {
  res.send("WELCOME TO SHARELTER");
});

const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log("Database connected successfully.");
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Unable to connect to the database:", error);
    process.exit(1); // Exit the process with an error code
  }
};

startServer();

app.use('/auth', authRoute);
app.use('/user', userRoute);
app.use('/admin', adminRoute);


// Global error-handling middleware
app.use((error, req, res, next) => {
  console.error(error);

  res.status(error.status || 500).json({
    status: false,
    message: error.message || "Internal server error"
  });
});
