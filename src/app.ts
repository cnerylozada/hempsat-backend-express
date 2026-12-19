import express from "express";
import morgan from "morgan";
import { API_PREFIX } from "./constants";
import healthRoutes from "./routes/health";
import authRoutes from "./routes/authentication";
import farmRoutes from "./routes/farms";
import userRoutes from "./routes/users";
import areasRoutes from "./routes/areas";
import practicesRoutes from "./routes/practices";
import checkInsRoutes from "./routes/check-ins";
import canonicalTemplatesRoutes from "./routes/canonical-templates";

const app = express();

morgan.token("user", (req) => (req as express.Request).userId ?? "anonymous");
app.use(morgan(":method :url :status :response-time ms - user=:user"));
app.use(express.json());

app.use(API_PREFIX, healthRoutes);
app.use(API_PREFIX, authRoutes);
app.use(API_PREFIX, farmRoutes);
app.use(API_PREFIX, userRoutes);
app.use(API_PREFIX, areasRoutes);
app.use(API_PREFIX, practicesRoutes);
app.use(API_PREFIX, checkInsRoutes);
app.use(API_PREFIX, canonicalTemplatesRoutes);

export default app;
