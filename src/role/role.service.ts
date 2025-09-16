import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Role } from './entities/role.entity';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RoleService {
  constructor(@InjectModel(Role) private readonly roleModel: typeof Role) {}

  async createRole(dto: CreateRoleDto): Promise<Role> {
    try {
      const exists = await this.roleModel.findOne({ where: { title: dto.title } });
      if (exists) {
        throw new HttpException('Role already exists', HttpStatus.CONFLICT);
      }
      return await this.roleModel.create({ ...dto });
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to create role',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateRole(id: string, dto: UpdateRoleDto): Promise<Role> {
    try {
      const role = await this.roleModel.findByPk(id);
      if (!role) {
        throw new HttpException('Role not found', HttpStatus.NOT_FOUND);
      }
      await role.update({ ...dto });
      return role;
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to update role',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async findByTitle(title: string): Promise<Role> {
    const role = await this.roleModel.findOne({ where: { title } });
    if (!role) {
      throw new HttpException(`Role with title "${title}" not found`, HttpStatus.NOT_FOUND);
    }
    return role;
  }

  async findOne(args: any): Promise<Role> {
    const role: any = await this.roleModel.findOne(args);
    return role;
  }
}
