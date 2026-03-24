import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';

export interface DashboardStats {
  stats: {
    products: number;
    users: number;
    sales: number;
    realProfit: number;
    lastMonthSales: number;
    orders: number;
  };
  quickStats: {
    pendingOrders: number;
    outOfStock: number;
    lowStock: number;
  };
  recentOrders: any[];
  categoriesBreakdown: { name: string; products: number }[];
  topProducts: { name: string; sales: number }[];
  monthlySales: { month: string; total: number }[];
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger('AnalyticsService');

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async getDashboardStats(): Promise<DashboardStats> {
    try {
      const [
        productsCount,
        usersCount,
        totalSalesData,
        lastMonthSalesData,
        totalOrders,
        pendingOrders,
        recentActivity,
        categoryBreakdown,
        topProducts,
        outOfStock,
        lowStock,
        realProfitData,
        monthlySalesData
      ] = await Promise.all([
        this.dataSource.query('SELECT COUNT(*) FROM "products"'),
        this.dataSource.query('SELECT COUNT(*) FROM "users"'),
        this.dataSource.query(`SELECT SUM(total) as total FROM "orders" WHERE status IN ('completado', 'entregado', 'pagado')`),
        this.dataSource.query(`SELECT SUM(total) as total FROM "orders" WHERE "createdAt" >= date_trunc('month', current_date - interval '1 month') AND "createdAt" < date_trunc('month', current_date) AND status IN ('completado', 'entregado', 'pagado')`),
        this.dataSource.query('SELECT COUNT(*) FROM "orders"'),
        this.dataSource.query(`SELECT COUNT(*) FROM "orders" WHERE status = 'pendiente'`),
        this.dataSource.query(`SELECT id, status, total, "createdAt" FROM "orders" ORDER BY "createdAt" DESC LIMIT 5`),
        this.dataSource.query(`SELECT category as name, COUNT(*) as products FROM "products" GROUP BY category ORDER BY products DESC`),
        this.dataSource.query(`SELECT p.title as name, SUM(oi.quantity) as sales FROM "order_items" oi JOIN "products" p ON oi."productId" = p.id GROUP BY p.id, p.title ORDER BY sales DESC LIMIT 5`),
        this.dataSource.query(`SELECT COUNT(*) FROM "products" WHERE stock <= 0`),
        this.dataSource.query(`SELECT COUNT(*) FROM "products" WHERE stock > 0 AND stock <= "lowStockThreshold"`),
        // Cálculo de Ganancia Real: (Precio Venta al comprar - Precio Costo Actual) * Cantidad Vendida
        this.dataSource.query(`
          SELECT SUM(("oi"."priceAtPurchase" - COALESCE(p."costPrice", 0)) * oi.quantity) as profit 
          FROM "order_items" oi 
          JOIN "products" p ON oi."productId" = p.id
          JOIN "orders" o ON oi."orderId" = o.id
          WHERE o.status IN ('completado', 'entregado', 'pagado')
        `),
        // Historial Mensual (Últimos 12 meses)
        this.dataSource.query(`
          SELECT 
            TO_CHAR("createdAt", 'Mon') as month,
            SUM(total) as total,
            MIN("createdAt") as date_order
          FROM "orders"
          WHERE status IN ('completado', 'entregado', 'pagado') AND "createdAt" >= current_date - interval '12 months'
          GROUP BY TO_CHAR("createdAt", 'Mon')
          ORDER BY date_order ASC
        `)
      ]);

      return {
        stats: {
          products: parseInt(productsCount[0].count),
          users: parseInt(usersCount[0].count),
          sales: parseFloat(totalSalesData[0].total || 0),
          realProfit: parseFloat(realProfitData[0].profit || 0),
          lastMonthSales: parseFloat(lastMonthSalesData[0].total || 0),
          orders: parseInt(totalOrders[0].count),
        },
        quickStats: {
          pendingOrders: parseInt(pendingOrders[0].count),
          outOfStock: parseInt(outOfStock[0].count),
          lowStock: parseInt(lowStock[0].count),
        },
        recentOrders: recentActivity,
        categoriesBreakdown: categoryBreakdown.map((c: any) => ({
          name: c.name,
          products: parseInt(c.products),
        })),
        topProducts: topProducts.map((p: any) => ({
          name: p.name,
          sales: parseInt(p.sales),
        })),
        monthlySales: monthlySalesData.map((m: any) => ({
          month: m.month,
          total: parseFloat(m.total || 0)
        })),
      };
    } catch (error) {
      this.logger.error('Error calculando estadísticas:', error);
      throw error;
    }
  }

  async getInventoryReport() {
    const [totalSkus, lowStockAlerts, outOfStock, urgentLowStock, topPerformer, slowMoving] = await Promise.all([
      this.dataSource.query('SELECT COUNT(*) FROM "products"'),
      this.dataSource.query(`SELECT COUNT(*) FROM "products" WHERE stock > 0 AND stock <= "lowStockThreshold"`),
      this.dataSource.query(`SELECT COUNT(*) FROM "products" WHERE stock <= 0`),
      this.dataSource.query(`SELECT id, title, stock, "lowStockThreshold", CASE WHEN stock <= 0 THEN 'OUT_OF_STOCK' WHEN stock <= "lowStockThreshold" / 2 THEN 'CRITICAL' ELSE 'WARNING' END as status FROM "products" WHERE stock <= "lowStockThreshold" ORDER BY stock ASC LIMIT 10`),
      this.dataSource.query(`SELECT p.id, p.title, p.stock, SUM(oi.quantity) as sales FROM "order_items" oi JOIN "products" p ON oi."productId" = p.id JOIN "orders" o ON oi."orderId" = o.id WHERE o."createdAt" >= date_trunc('month', current_date) GROUP BY p.id, p.title, p.stock ORDER BY sales DESC LIMIT 1`),
      this.dataSource.query(`SELECT p.id, p.title, p.stock, COALESCE(SUM(oi.quantity), 0) as sales FROM "products" p LEFT JOIN "order_items" oi ON oi."productId" = p.id LEFT JOIN "orders" o ON oi."orderId" = o.id AND o."createdAt" >= current_date - interval '30 days' GROUP BY p.id, p.title, p.stock ORDER BY sales ASC LIMIT 5`)
    ]);

    return {
      kpis: {
        totalSkus: parseInt(totalSkus[0].count),
        lowStockAlerts: parseInt(lowStockAlerts[0].count),
        outOfStock: parseInt(outOfStock[0].count),
      },
      urgentLowStock: urgentLowStock.map((p: any) => ({
        id: p.id,
        title: p.title,
        stock: parseInt(p.stock),
        threshold: parseInt(p.lowStockThreshold),
        status: p.status,
      })),
      topPerformer: topPerformer[0] ? {
        id: topPerformer[0].id,
        title: topPerformer[0].title,
        sales: parseInt(topPerformer[0].sales),
      } : null,
      slowMoving: slowMoving.map((p: any) => ({
        id: p.id,
        title: p.title,
        stock: parseInt(p.stock),
        monthlySales: parseInt(p.sales)
      })),
    };
  }

  async getNotifications() {
    const [lowStockProducts, pendingOrders, recentUsers] = await Promise.all([
      this.dataSource.query(`SELECT id, title, stock FROM "products" WHERE stock <= "lowStockThreshold" ORDER BY stock ASC LIMIT 5`),
      this.dataSource.query(`SELECT id, total, "createdAt" FROM "orders" WHERE status = 'pendiente' ORDER BY "createdAt" DESC LIMIT 5`),
      this.dataSource.query(`SELECT id, "fullName", "createdAt" FROM "users" WHERE "createdAt" >= current_date - interval '7 days' ORDER BY "createdAt" DESC LIMIT 5`)
    ]);

    const notifications = [];

    lowStockProducts.forEach((p) => {
      notifications.push({
        id: `stock-${p.id}`,
        title: p.stock <= 0 ? 'Producto sin stock' : 'Stock bajo',
        description: `El producto "${p.title}" tiene ${p.stock} unidades.`,
        time: new Date().toISOString(),
        type: 'alert',
        read: false,
      });
    });

    pendingOrders.forEach((o) => {
      notifications.push({
        id: `order-${o.id}`,
        title: 'Nuevo pedido pendiente',
        description: `Pedido #${o.id.substring(0, 8)} por $${Math.round(o.total)}`,
        time: o.createdAt,
        type: 'info',
        read: false,
      });
    });

    recentUsers.forEach((u) => {
      notifications.push({
        id: `user-${u.id}`,
        title: 'Nuevo usuario registrado',
        description: `${u.fullName} se ha unido.`,
        time: u.createdAt,
        type: 'success',
        read: false,
      });
    });

    return notifications.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
  }
}
