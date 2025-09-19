// import {
//   Table,
//   Column,
//   Model,
//   DataType,
//   CreatedAt,
//   UpdatedAt,
//   DeletedAt,
// } from 'sequelize-typescript';

// @Table({
//   tableName: 'base_entity',
//   timestamps: true,
//   paranoid: true,
// })
// export class BaseEntity extends Model {
//   @Column({
//     type: DataType.UUID,
//     defaultValue: DataType.UUIDV4,
//     primaryKey: true,
//   })
//   declare id: string;

//   @CreatedAt
//   @Column({ type: DataType.DATE })
//   declare createdAt: Date;

//   @UpdatedAt
//   @Column({ type: DataType.DATE })
//   declare updatedAt: Date;

//   @DeletedAt
//   @Column({ type: DataType.DATE })
//   declare deletedAt: Date;
// }
